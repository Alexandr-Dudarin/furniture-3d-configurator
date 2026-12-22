import type { CornerPlacement } from '../../configurator/wardrobeAssembly/arrangement'
import {
  CORNER_RODS,
  cornerRodEndpoints,
  cornerRodLabel,
  isCornerRod,
  type CornerRod,
} from '../../configurator/wardrobeAssembly/cornerRods'
import { ChoiceGrid } from '../assembly/ChoiceGrid'

function RodDiagram({ corner, rod }: { corner: CornerPlacement; rod: CornerRod }) {
  const { width, depth, origin, sign } = corner
  const [[x, z], [endX, endZ]] = cornerRodEndpoints(corner, rod)
  const left = sign === 1 ? origin[0] : origin[0] - width
  return (
    <svg viewBox={`${left - 0.04} ${origin[1] - 0.04} ${width + 0.08} ${depth + 0.08}`}>
      <polygon
        points={corner.polygon.map((p) => p.join(',')).join(' ')}
        fill="#edf2f7"
        stroke="#71839a"
        strokeWidth=".035"
      />
      <line x1={x} y1={z} x2={endX} y2={endZ} stroke="#18559c" strokeWidth=".075" strokeLinecap="round" />
    </svg>
  )
}

export function CornerRodPicker({
  corner,
  onChange,
}: {
  corner: CornerPlacement
  onChange: (rod: CornerRod) => void
}) {
  if (!corner.rod) return null
  return (
    <div className="assembly-field">
      <span>Направление штанги · вид сверху</span>
      <ChoiceGrid
        label="Направление штанги"
        value={corner.rod}
        choices={CORNER_RODS.map((rod) => ({
          id: rod,
          label: cornerRodLabel(rod, corner.id),
          preview: <RodDiagram corner={corner} rod={rod} />,
        }))}
        onChange={(value) => {
          if (isCornerRod(value)) onChange(value)
        }}
      />
      {corner.rod === 'side' && (
        <p className="assembly-summary">
          Если соседняя секция закрывает штангу, поверните сборку, чтобы заглянуть в угол.
        </p>
      )}
    </div>
  )
}
