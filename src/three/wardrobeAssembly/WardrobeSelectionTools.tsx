import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { WardrobeNavigation } from '../../components/wardrobe/useWardrobeNavigation'
import type { WardrobeAssemblyConfiguration } from '../../configurator/wardrobeAssembly/state'
import type { ThreeRuntime } from '../core/createThreeRuntime'
import type { ModulePicker } from './wardrobeInteraction'
import { moduleOutline, projectOutline } from './moduleOutline'
import './wardrobeSelection.css'

type Props = {
  navigation: Pick<WardrobeNavigation, 'scope' | 'moduleId' | 'moduleTitle' | 'openModule'>
  configuration: WardrobeAssemblyConfiguration
  runtimeRef: RefObject<ThreeRuntime | null>
  pickerRef: ModulePicker
}

export function WardrobeSelectionTools({ navigation, configuration, runtimeRef, pickerRef }: Props) {
  const [picking, setPicking] = useState(false)
  const path = useRef<SVGPathElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const { scope, moduleId, moduleTitle, openModule } = navigation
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
    if (!picking) return
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPicking(false)
    }
    const cancelOutside = (event: Event) => {
      if (event.target !== runtimeRef.current?.renderer.domElement &&
        !toolbar.current?.contains(event.target as Node)) setPicking(false)
    }
    pickerRef.current = (id) => {
      setPicking(false)
      openModule(id)
    }
    document.addEventListener('keydown', cancelOnEscape)
    document.addEventListener('pointerdown', cancelOutside)
    document.addEventListener('focusin', cancelOutside)
    return () => {
      pickerRef.current = null
      document.removeEventListener('keydown', cancelOnEscape)
      document.removeEventListener('pointerdown', cancelOutside)
      document.removeEventListener('focusin', cancelOutside)
    }
  }, [picking, pickerRef, openModule, runtimeRef])

  return <>
    {editing && (
      <svg className="wardrobe-outline" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true">
        <path ref={path} vectorEffect="non-scaling-stroke" />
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
    </div>
  </>
}
