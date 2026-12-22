import {
  FILLING_POSITION_STEP,
  ROD_RADIUS,
  PANEL_THICKNESS,
  wardrobeFillingFloor,
  fitWardrobeLayout,
  wardrobeShelfRange,
  wardrobeRodRange,
  wardrobeShelfLabel,
  wardrobeFreeSpaceBelow,
  type WardrobeAssemblyAction,
  type WardrobeFilling,
} from '../configurator/wardrobeAssembly/state'
import { SizeControl } from './assembly/SizeControl'
import { formatWardrobeCm as cm } from './wardrobe/format'

export function WardrobeFillingPositions({
  section,
  onAction,
}: {
  section: WardrobeFilling & { id: string }
  onAction: (action: WardrobeAssemblyAction) => void
}) {
  const manual = section.layout
  const available = !!manual || fitWardrobeLayout(section) !== null
  if (!section.shelves && !section.rod)
    return (
      <p className="assembly-summary">
        Добавьте полки или штангу в разделе «Наполнение секции», чтобы настроить их высоты.
      </p>
    )
  const rodRange = manual && section.rod ? wardrobeRodRange(section) : null
  return (
    <div className="wardrobe-filling-positions">
      <label className="wardrobe-toggle">
        <input
          type="checkbox"
          checked={!!manual}
          disabled={!available}
          onChange={(event) =>
            onAction({ type: 'set-layout-mode', id: section.id, manual: event.target.checked })
          }
        />
        Настроить высоты вручную
      </label>
      {!manual && available && (
        <p className="assembly-summary">
          Высоты можно менять с шагом 5 см. Снимите отметку, чтобы вернуть автоматическую раскладку.
        </p>
      )}
      {!available && (
        <p className="assembly-summary">
          Для этого количества полок не хватает места на сетке 5 см. Уменьшите число полок или увеличьте
          высоту модуля.
        </p>
      )}
      {manual && (
        <>
          <p className="assembly-summary">
            Полки: высота нижней поверхности от пола. {section.rod && 'Штанга: высота оси. '}Свободная
            высота — просвет между поверхностями; толщина деталей уже вычтена.
          </p>
          {manual.shelves.map((height, index) => {
            const range = wardrobeShelfRange(section, index),
              label = wardrobeShelfLabel(section, index)
            return (
              <div className="wardrobe-position" key={index}>
                <SizeControl
                  name={label}
                  value={height}
                  config={{ label, base: height, ...range, step: FILLING_POSITION_STEP }}
                  onChange={(value) =>
                    onAction({ type: 'move-shelf', id: section.id, index, height: value })
                  }
                />
                <p className="wardrobe-position-gap">
                  {section.rod && index === 0
                    ? `До верхнего края штанги: ${cm(height - manual.rod! - ROD_RADIUS)} см.`
                    : `Свободная высота под полкой: ${cm(wardrobeFreeSpaceBelow(section, index))} см.`}
                </p>
              </div>
            )
          })}
          {!section.rod && manual.shelves.length > 0 && (
            <p className="wardrobe-position-gap">
              Над верхней полкой до крышки:{' '}
              {cm(section.height - manual.shelves.at(-1)! - 2 * PANEL_THICKNESS)} см.
            </p>
          )}
          {rodRange && (
            <div className="wardrobe-position">
              <SizeControl
                name="Ось штанги"
                value={manual.rod!}
                config={{
                  label: 'Ось штанги',
                  base: manual.rod!,
                  ...rodRange,
                  step: FILLING_POSITION_STEP,
                }}
                onChange={(height) => onAction({ type: 'move-rod', id: section.id, height })}
              />
              <p className="wardrobe-position-gap">
                Свободное место под штангой:{' '}
                {cm(
                  manual.rod! -
                    ROD_RADIUS -
                    (section.shelves >= 2
                      ? manual.shelves[1] + PANEL_THICKNESS
                      : wardrobeFillingFloor(section)),
                )}{' '}
                см.
              </p>
            </div>
          )}
          <p className="assembly-summary">
            {section.rod
              ? 'Новые детали занимают свободное место, сохраняя выбранные высоты, когда это возможно. Полки без штанги нумеруются снизу вверх, поэтому после добавления номера могут измениться. Подтверждение нужно, если существующие детали придётся сдвинуть или убрать при смене наполнения или уменьшении секции.'
              : 'Полки нумеруются снизу вверх. Новые полки займут свободные промежутки. Снимите отметку, чтобы снова распределить полки равномерно.'}
          </p>
        </>
      )}
    </div>
  )
}
