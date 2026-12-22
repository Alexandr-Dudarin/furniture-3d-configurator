import { expect, it } from 'vitest'
import { createDefaultWardrobe, normalizeWardrobeAssembly, updateWardrobeAssembly } from './state'
import {
  createConfigurationUrl,
  createDefaultSession,
  readSavedSession,
  readSharedConfiguration,
} from '../savedConfiguration'
import { getConfigurationSummary } from '../configurationSummary'
import { wardrobePlacement, type WardrobeCorner } from './arrangement'

function l(corner: WardrobeCorner) {
  return normalizeWardrobeAssembly({
    ...createDefaultWardrobe(),
    arrangement: { kind: 'l', side: 'left', split: 1, corner },
  })
}

it('retains compatible manual shelves on both sides of the rod and restores their order on removal', () => {
  const original = l({ height: 2.2, shelves: 2, layout: { shelves: [0.45, 1.85] } })
  const withRail = updateWardrobeAssembly(original, { type: 'update-corner', patch: { rod: 'diagonal' } })
  expect(withRail.arrangement!.corner.layout).toEqual({ shelves: [1.85, 0.45], rod: 1.75 })
  const changed = updateWardrobeAssembly(withRail, { type: 'move-rod', id: 'corner-1', height: 1.4 })
  const switched = updateWardrobeAssembly(changed, { type: 'update-corner', patch: { rod: 'back' } })
  expect(switched.arrangement!.corner.layout).toEqual({ shelves: [1.85, 0.45], rod: 1.4 })
  expect(updateWardrobeAssembly(switched, { type: 'update-corner', patch: { rod: undefined } })).toEqual(
    original,
  )
})

it('preserves a high shelf; enforces grid, headroom and 60 cm clear below the rail', () => {
  const c = l({ height: 2.2, shelves: 1, layout: { shelves: [1.85] } })
  const rail = updateWardrobeAssembly(c, { type: 'update-corner', patch: { rod: 'side' } })
  expect(rail.arrangement!.corner.layout).toEqual({ shelves: [1.85], rod: 1.75 })
  const two = updateWardrobeAssembly(rail, { type: 'update-corner', patch: { shelves: 2 } })
  const raised = updateWardrobeAssembly(two, { type: 'move-shelf', id: 'corner-1', index: 1, height: 0.75 })
  expect(raised.arrangement!.corner.layout?.shelves).toEqual([1.85, 0.75])
  for (const height of [1, 1.35, 1.42, 1.8, NaN]) {
    expect(updateWardrobeAssembly(raised, { type: 'move-rod', id: 'corner-1', height })).toBe(raised)
  }
  const moved = updateWardrobeAssembly(raised, { type: 'move-rod', id: 'corner-1', height: 1.4 })
  expect(moved.arrangement!.corner.layout?.rod).toBe(1.4)
  expect(updateWardrobeAssembly(moved, { type: 'move-shelf', id: 'corner-1', index: 1, height: 0.8 })).toBe(
    moved,
  )
})

it('keeps both independent setups in v4 and repairs an unsupported rod only in its own corner', () => {
  const wardrobe = normalizeWardrobeAssembly({
    ...createDefaultWardrobe(),
    arrangement: {
      kind: 'u',
      split: 1,
      secondSplit: 2,
      corner: { height: 2.2, shelves: 2, rod: 'diagonal', layout: { shelves: [1.9, 0.45], rod: 1.5 } },
      secondCorner: { height: 1.5, shelves: 0, rod: 'side', layout: { shelves: [], rod: 1.3 } },
    },
  })
  const session = { ...createDefaultSession(), mode: 'wardrobe' as const, wardrobe }
  const url = new URL(createConfigurationUrl('https://example.test/', session))
  expect(readSavedSession(JSON.stringify(session))).toEqual({ session, notice: null })
  expect(readSharedConfiguration(url.href)).toEqual({ status: 'valid', wardrobe })
  const rows = getConfigurationSummary(session).rows
  expect(rows.find((r) => r.label === 'Угол 1: левый: штанга')?.value).toContain(
    'По диагонали · ось от пола: 150 см',
  )
  expect(rows.find((r) => r.label === 'Угол 2: правый: штанга')?.value).toContain(
    'Вдоль В · ось от пола: 130 см',
  )
  const data = JSON.parse(url.searchParams.get('config')!)
  data.wardrobe.arrangement.secondCorner.rod = 'unknown'
  url.searchParams.set('config', JSON.stringify(data))
  const result = readSharedConfiguration(url.href)
  expect(result.status).toBe('adjusted')
  expect(result.notice).toContain('штанг')
  expect(result.wardrobe!.arrangement!.corner).toEqual(wardrobe.arrangement!.corner)
  expect(wardrobePlacement(result.wardrobe!).corners[1].rod).toBeUndefined()
})
