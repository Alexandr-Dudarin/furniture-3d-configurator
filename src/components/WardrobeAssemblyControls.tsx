import { useRef, useState } from 'react'
import type { FurnitureMotionStore } from '../configurator/furnitureMotionStore'
import type {
  WardrobeAssemblyAction,
  WardrobeAssemblyConfiguration,
} from '../configurator/wardrobeAssembly/state'
import type { WardrobeNavigation } from './wardrobe/useWardrobeNavigation'
import { WardrobeModuleNavigator } from './wardrobe/WardrobeModuleNavigator'
import { ConfigurationSection } from './ConfigurationSection'
import { WardrobeArrangementControls } from './WardrobeArrangementControls'
import { WardrobeDoorControls } from './WardrobeDoorControls'
import { WardrobeHeightConfirmation } from './WardrobeHeightConfirmation'
import { WardrobeFillingPositions } from './WardrobeFillingPositions'
import { WardrobeSectionMaterials } from './WardrobeSectionMaterials'
import { WardrobeAssemblyOverview } from './wardrobe/WardrobeAssemblyOverview'
import { WardrobeSectionList } from './wardrobe/WardrobeSectionList'
import { WardrobeSectionDimensions } from './wardrobe/WardrobeSectionDimensions'
import { WardrobeFillingControls } from './wardrobe/WardrobeFillingControls'
import { WardrobeDrawerSettings } from './wardrobe/WardrobeDrawerSettings'
import { WardrobeCommonMaterials } from './wardrobe/WardrobeCommonMaterials'
import { WardrobeCornerControls } from './wardrobe/WardrobeCornerControls'
import { WardrobePlan } from './wardrobe/WardrobePlan'
import { useWardrobeSectionEditor } from './wardrobe/useWardrobeSectionEditor'
import './wardrobe/wardrobePanel.css'

type Props = {
  navigation: WardrobeNavigation
  motionStore: FurnitureMotionStore
  configuration: WardrobeAssemblyConfiguration
  onAction: (action: WardrobeAssemblyAction) => void
  onFrame: () => void
}
const GROUPS = [
  { id: 'dimensions', label: 'Размеры' },
  { id: 'filling', label: 'Наполнение' },
  { id: 'doors', label: 'Двери' },
  { id: 'materials', label: 'Материалы' },
] as const

export function WardrobeAssemblyControls({ configuration, onAction, onFrame, motionStore, navigation }: Props) {
  const { selected, index, scope, corner, cornerTitle, openModule, selectModule } = navigation
  const { scopeStart, showScope, assemblyButton, planSelection } = navigation
  const { pending, update, cancel, confirm } = useWardrobeSectionEditor(configuration, onAction, selected)
  const [group, setGroup] = useState<(typeof GROUPS)[number]['id']>('dimensions')
  const currentCard = useRef<HTMLButtonElement>(null)
  const materialsButton = useRef<HTMLButtonElement>(null)
  const showList = () => {
    const card = currentCard.current
    if (!card) return
    const list = card.closest('details')
    if (list) list.open = true
    card.focus({ preventScroll: true })
    card.scrollIntoView({ block: 'center' })
  }
  const showMaterials = () => {
    setGroup('materials')
    materialsButton.current?.focus()
  }
  return (
    <div className="wardrobe-assembly-controls">
      {pending && (
        <WardrobeHeightConfirmation
          current={pending.current}
          next={pending.next}
          number={configuration.sections.indexOf(pending.current) + 1}
          onCancel={cancel}
          onConfirm={confirm}
        />
      )}
      <WardrobeAssemblyOverview configuration={configuration} onFrame={onFrame} />
      {/* A sticky toolbar can already be visible far down the panel. Scroll to its original position. */}
      <div ref={scopeStart} aria-hidden="true" />
      <div
        className="wardrobe-scope-navigation"
        role="group"
        aria-label="Область настройки гардеробной"
      >
        {(
          [
            { id: 'assembly', label: 'Вся сборка' },
            { id: 'modules', label: 'Секции и углы' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            ref={item.id === 'assembly' ? assemblyButton : undefined}
            type="button"
            aria-pressed={scope === item.id}
            onClick={() => showScope(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div hidden={scope !== 'assembly'} role="region" aria-label="Настройки всей сборки">
        <p className="wardrobe-scope-hint">Форма, расположение сторон и общие материалы.</p>
        <WardrobeArrangementControls configuration={configuration} onAction={onAction} />
        <WardrobePlan configuration={configuration} selectedId={planSelection} onSelect={openModule} />
        <WardrobeCommonMaterials configuration={configuration} onAction={onAction} />
      </div>
      <div hidden={scope !== 'modules'} role="region" aria-label="Настройки секций и углов">
        <WardrobeSectionList
          configuration={configuration}
          selected={selected}
          index={index}
          selectedCornerId={corner?.id}
          currentCard={currentCard}
          onEdit={openModule}
          onSelect={selectModule}
          onAction={onAction}
        />
        <WardrobeModuleNavigator navigation={navigation} onShowList={showList} />
        {corner && (
          <WardrobeCornerControls
            key={corner.id}
            c={configuration}
            corner={corner}
            title={cornerTitle}
            onAction={onAction}
          />
        )}
        <div hidden={!!corner}>
          <div
            className="wardrobe-editor-navigation"
            role="group"
            aria-label="Настройки выбранной секции"
          >
            {GROUPS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={group === item.id}
                ref={item.id === 'materials' ? materialsButton : undefined}
                onClick={() => setGroup(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div hidden={group !== 'dimensions'}>
            <WardrobeSectionDimensions selected={selected} index={index} update={update} />
          </div>
          <div hidden={group !== 'filling'}>
            <WardrobeFillingControls selected={selected} update={update} />
            <ConfigurationSection
              title="Высоты полок и штанги"
              summary={
                selected.layout ? 'Настроены вручную · шаг 5 см' : 'Автоматическое расположение'
              }
            >
              <WardrobeFillingPositions key={selected.id} section={selected} onAction={onAction} />
            </ConfigurationSection>
            <WardrobeDrawerSettings
              selected={selected}
              update={update}
              motionStore={motionStore}
              onMaterials={showMaterials}
            />
          </div>
          <div hidden={group !== 'doors'}>
            <WardrobeDoorControls
              section={selected}
              store={motionStore}
              onChange={update}
              onMaterials={showMaterials}
            />
          </div>
          <div hidden={group !== 'materials'}>
            <WardrobeSectionMaterials
              configuration={configuration}
              section={selected}
              onAction={onAction}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
