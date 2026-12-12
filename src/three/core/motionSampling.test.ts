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
  it('uses centred distinct phases on both axes without moving the average image', () => {
    for (const axis of [0, 1]) {
      expect(motionOffsets.reduce((s, p) => s + p[axis], 0)).toBe(0)
      expect(new Set(motionOffsets.map(p => p[axis])).size).toBe(motionOffsets.length)
      expect(motionOffsets.every(p => Math.abs(p[axis]) < .5)).toBe(true)
    }
  })
})
