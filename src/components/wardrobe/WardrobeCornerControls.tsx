import { useState } from 'react'
import type { CornerPlacement } from '../../configurator/wardrobeAssembly/arrangement'
import {
  BODY_FINISHES,
  SECTION_DIMENSIONS,
  previewCornerUpdate,
  wardrobeFreeSpaceBelow,
  wardrobeShelfLimit,
  wardrobeFillingLabel,
  type WardrobeAssemblyAction,
  type WardrobeAssemblyConfiguration,
} from '../../configurator/wardrobeAssembly/state'
import { WardrobeFillingPositions } from '../WardrobeFillingPositions'
import { ConfigurationSection } from '../ConfigurationSection'
import { SizeControl } from '../assembly/SizeControl'
import { FinishPicker } from '../assembly/FinishPicker'
import { CustomSelect } from '../ui/CustomSelect/CustomSelect'
import { formatWardrobeCm as cm } from './format'

type CornerChange = { height: number } | { shelves: number }

export function WardrobeCornerControls({
  c,
  corner,
  title,
  onAction,
}: {
  c: WardrobeAssemblyConfiguration
  corner: CornerPlacement
  title: string
  onAction: (action: WardrobeAssemblyAction) => void
}) {
  const [pending, setPending] = useState<{
    source: WardrobeAssemblyConfiguration
    patch: CornerChange
  } | null>(null)
  const cornerId = corner.id === 'corner-2' ? 'corner-2' : 'corner-1'
  const filling = { ...corner, rod: false }
  const update = (patch: CornerChange) => {
    if (previewCornerUpdate(corner, patch).needsConfirmation) {
      setPending({ source: c, patch })
      return
    }
    setPending(null)
    onAction({ type: 'update-corner', cornerId, patch })
  }
  const patch = pending?.source === c ? pending.patch : null
  const preview = patch && previewCornerUpdate(corner, patch)
  return (
    <ConfigurationSection
      title={title}
      summary={`${cm(corner.width)} × ${cm(corner.depth)} см · ${wardrobeFillingLabel(filling)}`}
      initialOpen
    >
      <p className="assembly-summary">
        Открытый модуль с диагональным входом около 70 см. Размеры угла подстраиваются под глубину соседних
        сторон. Сейчас в углу доступны полки, без дверей, штанги и ящиков.
      </p>
      <SizeControl
        name={`Высота: ${title.toLowerCase()}`}
        value={corner.height}
        config={SECTION_DIMENSIONS.height}
        onChange={(height) => update({ height })}
      />
      <div className="assembly-field">
        <span>Полки углового модуля</span>
        <CustomSelect
          ariaLabel={`Полки: ${title.toLowerCase()}`}
          value={String(corner.shelves)}
          options={Array.from({ length: wardrobeShelfLimit(corner.height, false) + 1 }, (_, i) => ({
            value: String(i),
            label: i ? String(i) : 'Без полок',
          }))}
          onChange={(value) => update({ shelves: Number(value) })}
        />
      </div>
      {patch && preview && (
        <div className="assembly-notice" role="alert">
          <p>
            Высота угла: {cm(preview.corner.height)} см. Полок: {preview.corner.shelves}.
            {preview.removed > 0 && ` Уберём сверху: ${preview.removed} шт.`}
          </p>
          {preview.reset ? (
            <p>
              Для такого количества полок не хватает места с шагом 5 см. Полки распределятся равномерно,
              ручные высоты сбросятся.
            </p>
          ) : (
            preview.adjustments.map(({ label, before, after }) => (
              <p key={label}>
                {label}: {cm(before)} → {cm(after)} см.
              </p>
            ))
          )}
          <p>{'height' in patch ? 'Уменьшить высоту угла?' : 'Изменить количество полок?'}</p>
          <div className="wardrobe-section-actions">
            <button
              type="button"
              onClick={() => {
                onAction({ type: 'update-corner', cornerId, patch, confirmFillingChange: true })
                setPending(null)
              }}
            >
              {'height' in patch ? 'Уменьшить' : 'Применить'}
            </button>
            <button type="button" onClick={() => setPending(null)}>
              Отмена
            </button>
          </div>
        </div>
      )}
      {corner.shelves > 0 && (
        <>
          <p className="assembly-summary">
            {corner.layout
              ? 'Минимальный просвет между поверхностями — 20 см.'
              : `Полки распределены равномерно. Каждый просвет — около ${cm(wardrobeFreeSpaceBelow(filling, 0))} см.`}
          </p>
          <WardrobeFillingPositions section={filling} onAction={onAction} />
        </>
      )}
      <label className="wardrobe-toggle">
        <input
          type="checkbox"
          checked={!!corner.bodyFinish}
          onChange={(e) =>
            onAction({
              type: 'update-corner',
              cornerId,
              patch: { bodyFinish: e.target.checked ? c.bodyFinish : undefined },
            })
          }
        />
        Свой материал углового модуля
      </label>
      <FinishPicker
        label="Корпус и полки угла"
        allowReselect={!corner.bodyFinish}
        value={corner.bodyFinish ?? c.bodyFinish}
        ids={BODY_FINISHES}
        onChange={(bodyFinish) => onAction({ type: 'update-corner', cornerId, patch: { bodyFinish } })}
      />
    </ConfigurationSection>
  )
}
