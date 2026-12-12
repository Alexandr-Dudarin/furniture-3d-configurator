import { useId, useRef } from 'react'
import type { MotionQuality } from '../configurator/motionQuality'
import './motionQuality.css'

const choices = [
  { id: 'eco', label: 'Экономичное', short: 'Эко', hint: 'Меньше нагрузка. На мелких узорах возможна рябь.' },
  { id: 'balanced', label: 'Сбалансированное', short: 'Баланс', hint: 'Сглаживание подстраивается под плавность движения.' },
  { id: 'high', label: 'Высокое', short: 'Высокое', hint: 'Меньше ряби, но вращение может стать медленнее.' },
] as const

type Props = { value: MotionQuality; onChange: (quality: MotionQuality) => void }

export function MotionQualityControl({ value, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const active = useRef<HTMLButtonElement>(null)
  const title = useId()
  const selected = choices.find(item => item.id === value)!
  return <>
    <button className="motion-quality-trigger" type="button" aria-haspopup="dialog"
      aria-label={`Качество 3D: ${selected.label}`}
      onClick={() => {
        dialog.current?.showModal()
        active.current?.focus()
      }}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 7h3m6 0h9M3 17h9m6 0h3" />
        <circle cx="9" cy="7" r="3" /><circle cx="15" cy="17" r="3" />
      </svg>
      Качество 3D <span>{selected.short}</span>
    </button>
    <dialog className="motion-quality-dialog" ref={dialog} aria-labelledby={title}
      onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close()
      }}>
      <div className="motion-quality-options">
        <header>
          <h2 id={title}>Качество 3D</h2>
          <button type="button" aria-label="Закрыть настройки качества" onClick={() => dialog.current?.close()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
          </button>
        </header>
        <p>Сглаживание фасадов в движении</p>
        {choices.map(({ id, label, hint }) => (
          <button key={id} type="button" className="motion-quality-option"
            ref={id === value ? active : null} aria-pressed={id === value}
            aria-describedby={`${title}-${id}`} aria-label={label}
            onClick={() => {
              onChange(id)
              dialog.current?.close()
            }}>
            <strong>{label}</strong>
            <span id={`${title}-${id}`}>{hint}</span>
            {id === value && (
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-9" /></svg>
            )}
          </button>
        ))}
        <p>На неподвижный вид и PNG выбор не влияет.</p>
      </div>
    </dialog>
  </>
}
