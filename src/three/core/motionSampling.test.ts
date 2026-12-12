import { describe, expect, it } from 'vitest'
import { createMotionSamplingBudget, motionOffsets } from './motionSampling'

describe('moving quality budget', () => {
  it('never promotes a fast drag and adapts to alternating missed frames', () => {
    const b = createMotionSamplingBudget()
    let now = 0
    for (let i = 0; i < 120; i++) { now += 16; b.observe(now, 3) }
    expect(b.samples).toBe(2)
    for (const ms of [33, 16, 33, 16, 33]) { now += ms; b.observe(now, 3) }
    expect(b.samples).toBe(1)
    for (let i = 0; i < 160; i++) { now += 16; b.observe(now, 3) }
    expect(b.samples).toBe(1)
    b.pause() // one missing input frame is not a settled camera
    expect(b.samples).toBe(1)
    b.settle(now + 120)
    expect(b.samples).toBe(2)
  })
  it('observes CPU overload, respects cooldown and ignores slow non-AA frames', () => {
    const b = createMotionSamplingBudget()
    for (let i = 0; i < 10; i++) b.observe(i * 16, 15, false)
    expect(b.samples).toBe(2)
    for (let i = 10; i < 14; i++) b.observe(i * 16, 15)
    expect(b.samples).toBe(1)
    for (let i = 14; i < 110; i++) b.observe(i * 16, 3)
    b.pause()
    b.settle(1900)
    expect(b.samples).toBe(1)
  })
  it('ignores idle gaps and isolated stalls rather than oscillating on every frame', () => {
    const b = createMotionSamplingBudget()
    b.observe(0, 300); b.pause(); b.observe(10000, 300)
    expect(b.samples).toBe(2); expect(b.stats.meanMovingFrameMs).toBeNull()
    b.observe(10016, 3); b.observe(10049, 15); b.observe(10065, 3)
    expect(b.samples).toBe(2)
    b.observe(20000, 300); expect(b.samples).toBe(2)
  })
  it('keeps explicit choices stable across stalls and pauses, and restores adaptive mode on request', () => {
    const b = createMotionSamplingBudget()
    b.setQuality('high')
    for (let i = 0; i < 10; i++) b.observe(i * 35, 18)
    expect(b.samples).toBe(4)
    b.setQuality('eco')
    for (let i = 0; i < 180; i++) b.observe(500 + i * 16, 3)
    b.pause()
    b.settle(4000)
    expect(b.samples).toBe(1)
    b.setQuality('balanced')
    expect(b.samples).toBe(2)
    for (let i = 0; i < 5; i++) b.observe(5000 + i * 33, 3)
    expect(b.samples).toBe(1)
  })

  it.each([2, 4] as const)('centres all %i phases on both axes without moving the average image', count => {
    const offsets = motionOffsets[count]
    for (const axis of [0, 1]) {
      expect(offsets.reduce((s, p) => s + p[axis], 0)).toBe(0)
      expect(new Set(offsets.map(p => p[axis])).size).toBe(count)
      expect(offsets.every(p => Math.abs(p[axis]) < .5)).toBe(true)
    }
  })
})
