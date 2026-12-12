// This preference belongs to the device, never to the shared furniture design.
export type MotionQuality = 'eco' | 'balanced' | 'high'
export const MOTION_QUALITY_KEY = 'furniture-3d-configurator:motion-quality'

export function readMotionQuality(): MotionQuality {
  try {
    const saved = window.localStorage.getItem(MOTION_QUALITY_KEY)
    if (saved === 'eco' || saved === 'high') return saved
  } catch {
    // Storage may be disabled in a private window.
  }
  return 'balanced'
}

export function saveMotionQuality(value: MotionQuality) {
  try {
    window.localStorage.setItem(MOTION_QUALITY_KEY, value)
  } catch {
    // The current scene still uses the selected mode.
  }
}
