import { Vector3, type PerspectiveCamera } from 'three'
import { placementPolygon, wardrobePlacement } from '../../configurator/wardrobeAssembly/arrangement'
import { DOOR_BODY_GAP, DOOR_THICKNESS } from '../../configurator/wardrobeAssembly/doors'
import type { WardrobeAssemblyConfiguration } from '../../configurator/wardrobeAssembly/state'

// Mark the fixed opening, not the current pose of a moving door or drawer.
// Both placement polygons use edge 2–3 for the front (diagonal on corners).
export function moduleOutline(configuration: WardrobeAssemblyConfiguration, id: string) {
  const { sections, corners } = wardrobePlacement(configuration)
  const index = sections.findIndex((section) => section.id === id)
  const section = sections[index]
  const corner = corners.find((item) => item.id === id)
  if (!section && !corner) return []
  const front = corner?.polygon ?? placementPolygon(
    section, section.depth + (configuration.sections[index].doors ? DOOR_BODY_GAP + DOOR_THICKNESS : 0),
  )
  const height = corner?.height ?? section.height
  const [x1, z1] = front[2]
  const [x2, z2] = front[3]
  return [
    new Vector3(x1, 0, z1), new Vector3(x2, 0, z2),
    new Vector3(x2, height, z2), new Vector3(x1, height, z1),
  ]
}

// SVG uses the same normalized coordinates as the camera, with Y pointing down.
export function projectOutline(points: Vector3[], camera: PerspectiveCamera) {
  camera.updateMatrixWorld()
  const projected = new Vector3()
  let path = ''
  for (const point of points) {
    projected.copy(point).applyMatrix4(camera.matrixWorldInverse)
    if (projected.z >= -camera.near) return ''
    projected.applyMatrix4(camera.projectionMatrix)
    path += `${path ? 'L' : 'M'}${projected.x},${-projected.y}`
  }
  return path ? path + 'Z' : ''
}
