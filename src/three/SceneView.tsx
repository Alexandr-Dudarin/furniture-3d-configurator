import { wardrobeSectionCount } from '../configurator/wardrobeAssembly/arrangement'
import type { PngExportStore } from '../configurator/pngExportStore'
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Scene } from 'three'
import { getFurnitureDefinition, getFurnitureDefinitions } from '../configurator/furnitureRegistry'
import type { FurnitureMotionStore } from '../configurator/furnitureMotionStore'
import type { ConfiguratorStore } from '../configurator/configuratorStore'
import { ViewerStatus } from '../components/ViewerStatus'
import { MotionQualityControl } from '../components/MotionQualityControl'
import { readMotionQuality, saveMotionQuality } from '../configurator/motionQuality'
import { createThreeRuntime } from './core/createThreeRuntime'
import { combineFurnitureFrames } from './core/furnitureFraming'
import { createSceneEnvironment } from './core/createSceneEnvironment'
import { disposeMaterialFinishCache } from './materials/createMaterial'
import { disposeFurnitureSourceCache } from './furniture/model'
import { useCatalogScene } from './furniture/useCatalogScene'
import type { FurnitureView } from './furniture/furniturePresentation'
import { useTableAssemblyScene } from './tableAssembly/useTableAssemblyScene'
import { WardrobeSceneNavigation } from '../components/wardrobe/useWardrobeNavigation'
import { WardrobeSelectionTools } from './wardrobeAssembly/WardrobeSelectionTools'
import { useWardrobeAssemblyScene } from './wardrobeAssembly/useWardrobeAssemblyScene'
import { wardrobeClosedBounds } from '../configurator/wardrobeAssembly/state'

const wardrobeFrame = combineFurnitureFrames(getFurnitureDefinitions().filter(model => model.category === 'wardrobes').map(model => model.framing))

export default function SceneView({ store, furnitureView, motionStore, pngExport, wardrobeViewRevision = 0 }: { wardrobeViewRevision?: number; pngExport: PngExportStore; store: ConfiguratorStore; furnitureView: FurnitureView; motionStore: FurnitureMotionStore }) {
  const { session } = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const navigation = useContext(WardrobeSceneNavigation)
  const pickerRef = useRef<((id: string) => void) | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const runtimeRef = useRef<ReturnType<typeof createThreeRuntime> | null>(null)
  const anisotropyRef = useRef(1)
  const previousWardrobeCount = useRef(0)
  const [quality, setQuality] = useState(readMotionQuality)
  const [qualitySupported, setQualitySupported] = useState(false)

  useEffect(() => {
    if (!containerRef.current) return
    const runtime = createThreeRuntime(containerRef.current, { onMotionQualitySupport: setQualitySupported })
    let environment: ReturnType<typeof createSceneEnvironment>
    try {
      environment = createSceneEnvironment(runtime.scene, runtime.renderer)
    } catch (error) {
      runtime.dispose()
      throw error
    }
    runtimeRef.current = runtime
    sceneRef.current = runtime.scene
    anisotropyRef.current = runtime.renderer.capabilities.getMaxAnisotropy()
    return () => {
      runtimeRef.current = null
      sceneRef.current = null
      environment.dispose()
      runtime.dispose()
      disposeMaterialFinishCache()
      disposeFurnitureSourceCache()
    }
  }, [])

  useEffect(() => {
    runtimeRef.current?.setMotionQuality(quality)
  }, [quality])

  const selectedHeight = session.models[session.selectedModelId].dimensions.height
  const sectionCount = wardrobeSectionCount(session.wardrobe)
  const wardrobeSide = session.wardrobe.arrangement?.kind === 'u' ? 'u' : session.wardrobe.arrangement?.side ?? 'straight'
  const { width: wardrobeWidth, height: wardrobeHeight, depth: wardrobeDepth } = wardrobeClosedBounds(session.wardrobe)
  useEffect(() => {
    const definition = getFurnitureDefinition(session.selectedModelId)
    if (session.mode === 'wardrobe') {
      // Update the reset/resize envelope, but keep the current zoom during edits.
      runtimeRef.current?.framing.select('wardrobe-assembly', { width: wardrobeWidth, height: wardrobeHeight, depth: wardrobeDepth }, wardrobeSide === 'straight' ? 'wardrobe-assembly' : `wardrobe-assembly-${wardrobeSide}`, wardrobeHeight / 2, wardrobeSide === 'u' ? 0 : wardrobeSide === 'right' ? -1 : 1)
      if (previousWardrobeCount.current !== sectionCount) runtimeRef.current?.framing.reset()
      previousWardrobeCount.current = sectionCount
    } else if (session.mode === 'catalog' && definition.category === 'wardrobes') {
      runtimeRef.current?.framing.select(definition.id, wardrobeFrame, 'wardrobes')
    } else if (session.mode === 'catalog' && definition.category === 'dressers') {
      runtimeRef.current?.framing.select(definition.id, definition.framing, definition.id, selectedHeight / 2)
    } else {
      runtimeRef.current?.framing.select('tables')
    }
  }, [session.mode, session.selectedModelId, selectedHeight, sectionCount, wardrobeSide, wardrobeWidth, wardrobeHeight, wardrobeDepth])
  useEffect(() => {
    if (wardrobeViewRevision && store.getSnapshot().session.mode === 'wardrobe') {
      runtimeRef.current?.framing.reset(); runtimeRef.current?.invalidate()
    }
  }, [wardrobeViewRevision, store])

  const catalog = useCatalogScene(runtimeRef, anisotropyRef, store, session, furnitureView, motionStore)
  const assembly = useTableAssemblyScene(sceneRef, anisotropyRef, store, session.mode === 'builder', session.assembly)
  const wardrobe = useWardrobeAssemblyScene(runtimeRef, anisotropyRef, store, session.mode === 'wardrobe', session.wardrobe, motionStore, pickerRef)
  const preview = session.mode === 'wardrobe' ? wardrobe : session.mode === 'builder' ? assembly : catalog
  const definition = getFurnitureDefinition(session.selectedModelId)
  const style = session.models[session.selectedModelId].facadeStyle ?? definition.facades?.defaultStyle
  const detail = session.mode === 'wardrobe'
    ? session.wardrobe.sections.some(section => [section.drawers?.facadeStyle, section.doors?.facadeStyle]
        .some(value => value === 'fluted' || value === 'fluted-wide'))
    : session.mode === 'catalog' && !!definition.facades &&
      (style === 'fluted' || style === 'fluted-wide' || style === 'fluted-sides' || style === 'diagonal' ||
        style === 'herringbone' || style === 'herringbone-wide' || style === 'diamonds' || style === 'original')
  useEffect(() => {
    runtimeRef.current?.setDetailRefinement(detail)
    // Session edits can change geometry immediately; async finish/model readiness
    // invalidates again once resources arrive. Both catalog and builder use this.
    runtimeRef.current?.invalidate()
  }, [detail, session, furnitureView, preview.ready, preview.loading, preview.error])
  useEffect(() => {
    const runtime = runtimeRef.current
    if (!runtime || !preview.ready) return
    return pngExport.attach({ session, capture: () => {
      if (store.getSnapshot().session !== session) return Promise.reject(new Error('Configuration changed'))
      return runtime.capturePng()
    } })
  }, [pngExport, preview.ready, session, store, furnitureView])
  return <>
    <div className="scene-canvas" ref={containerRef} aria-label="3D-просмотр мебели" aria-busy={preview.loading} />
    {detail && qualitySupported && !preview.loading && !preview.error && (
      <MotionQualityControl value={quality} onChange={next => {
        setQuality(next)
        saveMotionQuality(next)
      }} />
    )}
    {navigation && session.mode === 'wardrobe' && !preview.loading && !preview.error && (
      <WardrobeSelectionTools navigation={navigation} configuration={session.wardrobe}
        runtimeRef={runtimeRef} pickerRef={pickerRef} />
    )}
    {preview.error
      ? <ViewerStatus message={preview.error} onRetry={preview.retry} />
      : preview.loading && <ViewerStatus message="Загружаем модель и материалы…" />}
  </>
}
