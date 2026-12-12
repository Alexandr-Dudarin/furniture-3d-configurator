import { createContext, useRef, useState } from 'react'
import { ARM_LABELS, wardrobeArmAt, wardrobePlacement } from '../../configurator/wardrobeAssembly/arrangement'
import type { WardrobeAssemblyConfiguration } from '../../configurator/wardrobeAssembly/state'

// Navigation is local to the editor. It never changes the saved configuration.
export function useWardrobeNavigation(configuration: WardrobeAssemblyConfiguration) {
  const [scope, setScope] = useState<'assembly' | 'modules'>('assembly')
  const [sectionId, setSectionId] = useState<string | null>(null)
  const [cornerId, setCornerId] = useState<string | null>(null)
  const editorHeading = useRef<HTMLHeadingElement>(null)
  const assemblyButton = useRef<HTMLButtonElement>(null)
  const scopeStart = useRef<HTMLDivElement>(null)
  const { sections } = configuration
  const { corners } = wardrobePlacement(configuration)
  const selected = sections.find((item) => item.id === sectionId) ?? sections[0]
  const index = sections.indexOf(selected)
  const corner = corners.find((item) => item.id === cornerId)
  // Reusing an ID after removal must not bring back a stale selection.
  if (cornerId && !corner) setCornerId(null)
  if ((sectionId !== null || scope === 'modules') && selected.id !== sectionId) setSectionId(selected.id)

  const moduleId = corner?.id ?? selected.id
  const moduleIds = [...sections, ...corners].map((item) => item.id)
  const position = moduleIds.indexOf(moduleId)
  const cornerTitle =
    configuration.arrangement?.kind === 'u'
      ? cornerId === 'corner-2' ? 'Угол 2: правый' : 'Угол 1: левый'
      : 'Угловой модуль'
  const moduleTitle = corner
    ? cornerTitle
    : `Секция ${index + 1}${configuration.arrangement ? ` · сторона ${ARM_LABELS[wardrobeArmAt(configuration, index)]}` : ''}`

  function selectModule(id: string) {
    setScope('modules')
    if (corners.some((item) => item.id === id)) setCornerId(id)
    else {
      setCornerId(null)
      setSectionId(id)
    }
  }

  function openModule(id: string) {
    if (!moduleIds.includes(id)) return
    selectModule(id)
    requestAnimationFrame(() => {
      editorHeading.current?.focus({ preventScroll: true })
      editorHeading.current?.scrollIntoView({ block: 'start' })
    })
  }

  function showScope(next: typeof scope) {
    setScope(next)
    requestAnimationFrame(() => {
      if (next === 'assembly') assemblyButton.current?.focus({ preventScroll: true })
      scopeStart.current?.scrollIntoView({ block: 'start' })
    })
  }

  function clearSelection() {
    setSectionId(null)
    setCornerId(null)
    showScope('assembly')
  }

  return {
    scope, showScope, scopeStart, selected, index, corner, cornerTitle, moduleId, moduleTitle,
    planSelection: corner?.id ?? sectionId, assemblyButton, clearSelection,
    previousId: moduleIds[position - 1], nextId: moduleIds[position + 1],
    selectModule, openModule, editorHeading,
  }
}

export type WardrobeNavigation = ReturnType<typeof useWardrobeNavigation>
export type WardrobeSceneControls = Pick<WardrobeNavigation,
  'scope' | 'moduleId' | 'moduleTitle' | 'openModule' | 'clearSelection'
>
export const WardrobeSceneNavigation = createContext<WardrobeSceneControls | null>(null)
