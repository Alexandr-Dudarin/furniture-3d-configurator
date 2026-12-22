import type { CornerPlacement, PointXZ, WardrobeCorner } from './arrangement'
import { SECOND_CORNER_ID } from './arrangement'
import { BACK_THICKNESS, PANEL_THICKNESS, type WardrobeFilling } from './layout'

export const CORNER_RODS = ['diagonal', 'back', 'side'] as const
export type CornerRod = (typeof CORNER_RODS)[number]

export function isCornerRod(value: unknown): value is CornerRod {
  return CORNER_RODS.some((rod) => rod === value)
}

export function cornerFilling({ height, shelves, rod, layout }: WardrobeCorner): WardrobeFilling {
  return { height, shelves, rod: !!rod, layout }
}

export function cornerRodLabel(rod: CornerRod, id: string) {
  if (rod === 'diagonal') return 'По диагонали'
  if (rod === 'back') return 'Вдоль А'
  return id === SECOND_CORNER_ID ? 'Вдоль В' : 'Вдоль Б'
}

// The front edge of the inset pentagonal shelf is x + z = constant.
// Both the diagrams and the scene use the same endpoints in world metres.
export const CORNER_BOARD_REVEAL = 0.002
export function cornerRodEndpoints(corner: CornerPlacement, rod: CornerRod): [PointXZ, PointXZ] {
  const { width, depth, depthA, sign, origin } = corner
  const world = (x: number, z: number): PointXZ => [origin[0] + sign * x, origin[1] + z]
  const endX = width - PANEL_THICKNESS
  const endZ = depth - PANEL_THICKNESS
  const front = endX + depthA - CORNER_BOARD_REVEAL
  const inset = 0.27
  if (rod === 'diagonal') {
    const line = front - inset * Math.SQRT2
    const margin = inset / Math.SQRT2
    const x = endX - margin
    const z = endZ - margin
    return [world(line - z, z), world(x, line - x)]
  }
  const offset = BACK_THICKNESS + inset
  const start = BACK_THICKNESS + 0.05
  // On shallow arms shorten the open end to leave room for a hanger.
  const last = front - offset - inset
  return rod === 'back'
    ? [world(start, offset), world(Math.min(endX - 0.05, last), offset)]
    : [world(offset, start), world(offset, Math.min(endZ - 0.05, last))]
}
