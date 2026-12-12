import type { WardrobeNavigation } from './useWardrobeNavigation'

type Props = {
  navigation: WardrobeNavigation
  onShowList: () => void
}

export function WardrobeModuleNavigator({ navigation, onShowList }: Props) {
  const { previousId, nextId, selectModule, moduleTitle, editorHeading } = navigation
  return (
    <div className="wardrobe-selected-context">
      <h3 ref={editorHeading} tabIndex={-1} aria-live="polite">
        {moduleTitle}
      </h3>
      <button type="button" className="wardrobe-module-list" onClick={onShowList}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z" />
        </svg>
        К списку
      </button>
      <div role="group" aria-label="Переключение модулей">
        <button type="button" aria-label="Предыдущий модуль" title="Предыдущий модуль"
          disabled={!previousId} onClick={() => selectModule(previousId)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 5-5 5 5 5" /></svg>
        </button>
        <button type="button" aria-label="Следующий модуль" title="Следующий модуль"
          disabled={!nextId} onClick={() => selectModule(nextId)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5" /></svg>
        </button>
      </div>
    </div>
  )
}
