import { ExtrudeGeometry, Shape } from 'three'
import { wardrobePlacement, type PointXZ, type CornerPlacement } from '../../configurator/wardrobeAssembly/arrangement'
import { CORNER_BOARD_REVEAL, cornerFilling, cornerRodEndpoints } from '../../configurator/wardrobeAssembly/cornerRods'
import { wardrobeRodY, wardrobeShelfYs, ROD_RADIUS, PANEL_THICKNESS as panel, BACK_THICKNESS as back, PLINTH_HEIGHT as plinth } from '../../configurator/wardrobeAssembly/layout'
import type { WardrobeAssemblyConfiguration } from '../../configurator/wardrobeAssembly/state'
import type { Part } from './parts'

export function planCornerModule(config: WardrobeAssemblyConfiguration): Part[] {
  return wardrobePlacement(config).corners.flatMap(planCorner)
}
function planCorner(corner: CornerPlacement): Part[] {
  const { width: w, depth: d, depthA, depthB, sign, origin, height: h, id } = corner
  const parts: Part[] = []
  const world = (x: number, y: number, z: number): Part['position'] => [origin[0] + sign * x, y, origin[1] + z]
  const add = (name: string, size: Part['size'], position: Part['position'], rotationY = 0) => parts.push({ sectionId: id, name: `${id}/${name}`, shape: 'panel', slot: 'body', size, position, rotationY })
  add('Side_A', [panel, h, depthA], world(w - panel / 2, h / 2, depthA / 2))
  add('Side_B', [depthB - back, h, panel], world((depthB + back) / 2, h / 2, d - panel / 2))
  add('Back_A', [w - panel, h - plinth, back], world((w - panel) / 2, (h + plinth) / 2, back / 2))
  add('Back_B', [back, h - plinth, d - back], world(back / 2, (h + plinth) / 2, (d + back) / 2))
  const polygon: PointXZ[] = [[back, back], [w - panel, back], [w - panel, depthA - CORNER_BOARD_REVEAL], [depthB - CORNER_BOARD_REVEAL, d - panel], [back, d - panel]]
    .map(([x, z]) => [sign * (x - w / 2), z - d / 2])
  const board = (name: string, y: number) => parts.push({ sectionId: id, name: `${id}/${name}`, shape: 'corner-board', slot: 'body', size: [w, panel, d], polygon, position: world(w / 2, y, d / 2) })
  board('Top', h - panel / 2)
  board('Bottom', plinth + panel / 2)
  const filling = cornerFilling(corner)
  const ys = wardrobeShelfYs(filling)
  ys.forEach((y, i) => board(`Shelf_${i + 1}`, y))
  if (corner.rod) {
    const [[x, z], [endX, endZ]] = cornerRodEndpoints(corner, corner.rod)
    const dx = endX - x, dz = endZ - z
    const y = wardrobeRodY(filling)
    parts.push({
      sectionId: id, name: `${id}/Rail`, shape: 'rod', slot: 'hardware',
      axis: 'x', rotationY: -Math.atan2(dz, dx),
      size: [ROD_RADIUS, Math.hypot(dx, dz), ROD_RADIUS],
      position: [x + dx / 2, y, z + dz / 2],
    })
    // Both mounts are suspended from the upper shelf or lid, never the thin back.
    const ceiling = ys.length ? ys[0] - panel / 2 : h - panel
    const foot = .005
    for (const [i, t] of [.1, .9].entries()) {
      const px = x + dx * t, pz = z + dz * t
      const support = ceiling - foot - y
      parts.push({
        sectionId: id, name: `${id}/Bracket_${i + 1}`, shape: 'rod', slot: 'hardware',
        axis: 'y', size: [.007, support, .007], position: [px, y + support / 2, pz],
      }, {
        sectionId: id, name: `${id}/Mount_${i + 1}`, shape: 'rod', slot: 'hardware',
        axis: 'y', size: [.019, foot, .019], position: [px, ceiling - foot / 2, pz],
      })
    }
  }
  // Recess the plinth behind the diagonal opening, with no floating feet.
  const dx = w - panel - depthB, dz = depthA - (d - panel)
  add('Plinth', [Math.hypot(dx, dz), plinth, panel], world((w - panel + depthB) / 2 - .02, plinth / 2, (depthA + d - panel) / 2 - .02), Math.atan2(-dz, sign * dx))
  return parts
}
export function createCornerBoard(polygon: PointXZ[], thickness: number) {
  const shape = new Shape()
  polygon.forEach(([x, z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z))
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, { depth: thickness, steps: 1, bevelEnabled: false, curveSegments: 1 })
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, -thickness / 2, 0)
  return geometry
}
