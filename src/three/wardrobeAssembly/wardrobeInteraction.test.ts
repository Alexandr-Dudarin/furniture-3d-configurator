import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { expect, it, vi } from 'vitest'
import { createDefaultWardrobe, normalizeWardrobeAssembly, updateWardrobeAssembly } from '../../configurator/wardrobeAssembly/state'
import { createWardrobeAssembly } from './wardrobeAssembly'
import { moduleOutline, projectOutline } from './moduleOutline'
import { wardrobeInteraction, type ModulePicker } from './wardrobeInteraction'

it('selects a closed front without opening it and allows the next normal tap to open it', () => {
  const config = normalizeWardrobeAssembly({ sections: [
    { id: 'section-6', width: .6, doors: { count: 1, hinge: 'left' } },
    { id: 'section-8', drawers: { count: 2, height: .2 } },
  ] })
  const assembly = createWardrobeAssembly(config)
  const pick = vi.fn()
  const ref: ModulePicker = { current: pick }
  const interaction = wardrobeInteraction(assembly.motion, ref)
  try {
    const door = assembly.group.getObjectByName('section-6/Door_Left/Front')!
    const drawer = assembly.group.getObjectByName('section-8/Drawer_1/Front')!
    const initial = assembly.motion.getStates()
    interaction.toggle(interaction.findPart(door)!)
    interaction.toggle(interaction.findPart(drawer)!)
    expect(pick.mock.calls).toEqual([['section-6'], ['section-8']])
    expect(assembly.motion.getStates()).toEqual(initial)
    // Cancelling a selection between pointerdown and pointerup must not open a door.
    const down = interaction.findPart(door)
    ref.current = null
    expect(interaction.findPart(door)).not.toBe(down)
    interaction.toggle(down!)
    expect(assembly.motion.getStates()).toEqual(initial)
    interaction.toggle(interaction.findPart(door)!)
    interaction.toggle(interaction.findPart(drawer)!)
    expect(assembly.motion.getStates().filter(part => part.open).map(part => part.id).sort())
      .toEqual(['section-6/Door_Left', 'section-8/Drawer_1'])
    const front = new Box3().setFromObject(door)
    expect(moduleOutline(config, 'section-6')[0].z).toBeCloseTo(front.max.z, 6)
  } finally { assembly.dispose() }
})

it('maps the two diagonal openings and opposite rows independently when rotating the camera', () => {
  const config = updateWardrobeAssembly(createDefaultWardrobe(), { type: 'set-arrangement', kind: 'u' })
  const assembly = createWardrobeAssembly(config)
  try {
    const pick = vi.fn()
    const interaction = wardrobeInteraction(assembly.motion, { current: pick })
    const camera = new PerspectiveCamera(45, 1, .01, 30)
    camera.position.set(0, 1, 5)
    for (const id of ['corner-1', 'corner-2']) {
      const top = assembly.group.getObjectByName(id + '/Top')!
      interaction.toggle(interaction.findPart(top)!)
      const points = moduleOutline(config, id)
      const bounds = new Box3().setFromObject(top).expandByScalar(.03)
      expect(points.slice(2).every(point => bounds.containsPoint(point))).toBe(true)
      expect(Math.abs(points[0].x - points[1].x)).toBeCloseTo(.5)
      expect(Math.abs(points[0].z - points[1].z)).toBeCloseTo(.5)
    }
    expect(pick.mock.calls).toEqual([['corner-1'], ['corner-2']])
    const left = moduleOutline(config, 'section-2'), right = moduleOutline(config, 'section-3')
    expect(left[0].x).toBeCloseTo(left[1].x)
    expect(right[0].x).toBeCloseTo(right[1].x)
    expect(left[0].x).toBeLessThan(right[0].x)
    const path = projectOutline(left, camera)
    expect(path).toMatch(/^M.*Z$/)
    camera.lookAt(new Vector3(1, 1, 0))
    expect(projectOutline(left, camera)).not.toBe(path)
    camera.lookAt(new Vector3(0, 1, 10))
    expect(projectOutline(left, camera)).toBe('')
  } finally { assembly.dispose() }
})
