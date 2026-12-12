import type { MotionQuality } from '../../configurator/motionQuality'

// Spatial samples belong to ONE camera/content state. Never reuse a previous
// animation frame: doors, highlights and silhouettes must not leave trails.
export const motionOffsets = {
  2: [[-.25, -.25], [.25, .25]],
  4: [[-.375, -.125], [-.125, .375], [.125, -.375], [.375, .125]],
} as const

/** Conservative frame-cadence heuristic, not a GPU timer or a device benchmark. */
export function createMotionSamplingBudget() {
  let quality: MotionQuality = 'balanced'
  let samples: 1 | 2 | 4 = 2
  let previous: number | null = null, fast = 0, cooldownUntil = 0
  let intervals = 0, intervalSum = 0, frames = 0, cpuSum = 0
  const slowFrames: number[] = []

  return {
    setQuality(next: MotionQuality) {
      if (next === quality) return
      quality = next
      samples = next === 'eco' ? 1 : next === 'high' ? 4 : 2
      previous = null
      slowFrames.length = 0
      fast = 0
      cooldownUntil = 0
    },
    observe(now: number, submissionMs: number, adaptive = true) {
      frames++; cpuSum += Math.max(0, submissionMs)
      const interval = previous === null ? 0 : now - previous
      previous = now
      // Loading, pauses, background tabs and idle refinement are not moving FPS.
      if (interval <= 0 || interval > 1000) {
        slowFrames.length = 0
        if (interval > 1000) fast = 0
        return
      }
      intervals++; intervalSum += interval
      if (!adaptive || quality !== 'balanced') return
      if (samples === 1) {
        fast = interval < 19 && submissionMs < 8 ? fast + 1 : 0
        return
      }
      // Alternating 16/33 ms frames are visibly uneven, too. Count three
      // misses in the last eight moving frames, not just consecutive misses.
      if (interval > 24 || submissionMs > 12) {
        slowFrames.push(frames)
        if (slowFrames.length > 3) slowFrames.shift()
        if (slowFrames.length === 3 && frames - slowFrames[0] < 8) {
          samples = 1
          cooldownUntil = now + 2000
          fast = 0
          slowFrames.length = 0
        }
      }
    },
    pause() {
      previous = null
      slowFrames.length = 0
    },
    // Never increase the cost of a continuous drag. Wait for the renderer's
    // settled pose, not just a single frame without an input event.
    settle(now: number) {
      if (quality === 'balanced' && samples === 1 && fast >= 90 && now >= cooldownUntil) {
        samples = 2
        fast = 0
      }
    },
    get samples() { return samples },
    get stats() {
      return {
        quality, samples, movingFrames: frames,
        meanMovingFrameMs: intervals ? intervalSum / intervals : null,
        meanSubmissionMs: frames ? cpuSum / frames : null,
      }
    },
  }
}
