import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { wardrobePlacement } from '../../configurator/wardrobeAssembly/arrangement'
import { CORNER_RODS } from '../../configurator/wardrobeAssembly/cornerRods'
import {
  normalizeWardrobeAssembly,
  updateWardrobeAssembly,
} from '../../configurator/wardrobeAssembly/state'
import { createWardrobeAssembly } from './wardrobeAssembly'

it.each([
  [0.4, 0.4],
  [0.4, 0.8],
  [0.8, 0.4],
  [0.8, 0.8],
])('keeps rails inside mirrored corners and mounts on the correct board at %s / %s m', (depthA, depthB) => {
  const config = normalizeWardrobeAssembly({
    sections: [{ depth: depthA }, { depth: depthB }, { depth: depthB }],
    arrangement: {
      kind: 'u',
      split: 1,
      secondSplit: 2,
      corner: { height: 2.2, shelves: 2, rod: 'diagonal', layout: { shelves: [1.95, 0.4], rod: 1.75 } },
      secondCorner: { height: 1.5, shelves: 0, rod: 'side' },
    },
  })
  const scene = createWardrobeAssembly(config)
  let c = config
  for (const rod of CORNER_RODS) {
    for (const cornerId of ['corner-1', 'corner-2'] as const) {
      c = updateWardrobeAssembly(c, { type: 'update-corner', cornerId, patch: { rod } })
    }
    scene.update(c)
    for (const p of wardrobePlacement(c).corners) {
      const mesh = (name: string) => scene.group.getObjectByName(`${p.id}/${name}`)! as Mesh
      const rail = mesh('Rail')
      const axis = new Vector3(0, 1, 0).applyQuaternion(rail.quaternion)
      const y = p.id === 'corner-1' ? 1.75 : 1.2
      expect(rail.position.y).toBeCloseTo(y)
      if (rod === 'diagonal') expect(axis.x * axis.z * p.sign).toBeCloseTo(-0.5)
      else expect(Math.abs(axis[rod === 'back' ? 'x' : 'z'])).toBeCloseTo(1)
      // Check the actual rotated mesh, including its radius, against all five edges.
      const v = rail.geometry.getAttribute('position')
      for (let i = 0; i < v.count; i++) {
        const point = rail.localToWorld(new Vector3().fromBufferAttribute(v, i))
        const x = (point.x - p.origin[0]) * p.sign,
          z = point.z - p.origin[1]
        expect(x > 0.004 && x < p.width - 0.016 && z > 0.004 && z < p.depth - 0.016).toBe(true)
        expect(x + z).toBeLessThan(p.width + p.depthA - 0.018)
      }
      const ceiling = new Box3().setFromObject(mesh(p.shelves ? 'Shelf_1' : 'Top')).min.y
      for (const i of [1, 2]) {
        const post = mesh(`Bracket_${i}`),
          plate = mesh(`Mount_${i}`)
        const delta = post.position.clone().sub(rail.position).setY(0)
        expect(delta.cross(axis).length()).toBeCloseTo(0)
        expect(new Box3().setFromObject(post).min.y).toBeCloseTo(y)
        expect(new Box3().setFromObject(post).max.y).toBeCloseTo(new Box3().setFromObject(plate).min.y)
        expect(new Box3().setFromObject(plate).max.y).toBeCloseTo(ceiling)
      }
    }
  }
  scene.dispose()
})

it('moves the rail without shifting its ceiling, inherits hardware and removes every mount', async () => {
  let c = normalizeWardrobeAssembly({
    sections: [{ rod: false }, { rod: false }],
    arrangement: {
      kind: 'l',
      side: 'right',
      split: 1,
      corner: {
        height: 2.2,
        shelves: 1,
        rod: 'back',
        bodyFinish: 'oak-black',
        layout: { shelves: [1.9], rod: 1.7 },
      },
    },
  })
  const scene = createWardrobeAssembly(c, {
    createMaterial: async (id) => new MeshStandardMaterial({ name: id }),
  })
  const part = (name: string) => scene.group.getObjectByName(`corner-1/${name}`) as Mesh
  c = updateWardrobeAssembly(c, { type: 'move-rod', id: 'corner-1', height: 1.5 })
  c = updateWardrobeAssembly(c, {
    type: 'set-wardrobe-finish',
    slot: 'hardwareFinish',
    finishId: 'metal-brass-satin',
  })
  scene.update(c)
  await scene.setFinishes(c)
  expect(part('Rail').position.y).toBe(1.5)
  expect(new Box3().setFromObject(part('Mount_1')).max.y).toBeCloseTo(1.9)
  for (const name of ['Rail', 'Bracket_1', 'Mount_2']) {
    expect((part(name).material as MeshStandardMaterial).name).toBe('metal-brass-satin')
  }
  expect((part('Shelf_1').material as MeshStandardMaterial).name).toBe('oak-black')
  scene.update(updateWardrobeAssembly(c, { type: 'update-corner', patch: { rod: undefined } }))
  for (const name of ['Rail', 'Bracket_1', 'Bracket_2', 'Mount_1', 'Mount_2'])
    expect(part(name)).toBeUndefined()
  scene.dispose()
})
