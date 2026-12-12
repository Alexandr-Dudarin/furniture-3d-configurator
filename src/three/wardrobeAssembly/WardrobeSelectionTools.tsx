import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { WardrobeSceneControls } from '../../components/wardrobe/useWardrobeNavigation'
import type { WardrobeAssemblyConfiguration } from '../../configurator/wardrobeAssembly/state'
import type { ThreeRuntime } from '../core/createThreeRuntime'
import type { ModulePicker } from './wardrobeInteraction'
import { moduleOutline, projectOutline } from './moduleOutline'
import './wardrobeSelection.css'

type Props = {
  navigation: WardrobeSceneControls
  configuration: WardrobeAssemblyConfiguration
  runtimeRef: RefObject<ThreeRuntime | null>
  pickerRef: ModulePicker
}

export function WardrobeSelectionTools({ navigation, configuration, runtimeRef, pickerRef }: Props) {
  const [picking, setPicking] = useState(false)
  const outlineId = useId()
  const path = useRef<SVGPathElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const { scope, moduleId, moduleTitle, openModule, clearSelection } = navigation
  const editing = scope === 'modules' && !picking

  useLayoutEffect(() => {
    const runtime = runtimeRef.current
    const outline = path.current
    if (!editing || !runtime || !outline) return
    const points = moduleOutline(configuration, moduleId)
    const update = () => outline.setAttribute('d', projectOutline(points, runtime.camera))
    update()
    return runtime.addCameraListener(update)
  }, [editing, configuration, moduleId, runtimeRef])

  useLayoutEffect(() => {
    if (!editing && !picking) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return
      if (picking) setPicking(false)
      else if (!(event.target instanceof Element &&
        event.target.closest('input, textarea, select, dialog, [role="dialog"], [role="combobox"]'))) {
        clearSelection()
      }
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [editing, picking, clearSelection])

  useLayoutEffect(() => {
    if (!picking) return
    const cancelOutside = (event: Event) => {
      if (event.target !== runtimeRef.current?.renderer.domElement &&
        !toolbar.current?.contains(event.target as Node)) setPicking(false)
    }
    pickerRef.current = (id) => {
      setPicking(false)
      openModule(id)
    }
    document.addEventListener('pointerdown', cancelOutside)
    document.addEventListener('focusin', cancelOutside)
    return () => {
      pickerRef.current = null
      document.removeEventListener('pointerdown', cancelOutside)
      document.removeEventListener('focusin', cancelOutside)
    }
  }, [picking, pickerRef, openModule, runtimeRef])

  return <>
    {editing && (
      <svg className="wardrobe-outline" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true">
        <g stroke="white" strokeWidth="4.5" opacity=".75">
          <path id={outlineId} ref={path} vectorEffect="non-scaling-stroke" />
        </g>
        <use href={`#${outlineId}`} />
      </svg>
    )}
    <div className="wardrobe-scene-tools" ref={toolbar}>
      <button type="button" aria-pressed={picking} onClick={() => setPicking(!picking)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={picking ? 'M6 6l12 12M6 18 18 6' : 'M8 3H4v4M16 3h4v4M4 15v4h4M10 9l4 12 2-5 5-2Z'} />
        </svg>
        {picking ? 'Отмена' : 'Выбрать в 3D'}
      </button>
      <span role="status">
        {picking ? configuration.arrangement ? 'Нажмите на секцию или угол' : 'Нажмите на секцию'
          : editing ? moduleTitle : ''}
      </span>
      {editing && (
        <button type="button" className="wardrobe-clear-selection" onClick={clearSelection}
          aria-label="Снять выбор" title="Снять выбор (Esc)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
          <span>Снять выбор</span>
        </button>
      )}
    </div>
  </>
}
