import * as THREE from 'three'
import { createProgressiveRenderer } from './progressiveRenderer'
import type { MotionQuality } from '../../configurator/motionQuality'
import { createFurnitureFraming } from './furnitureFraming'
import { createCameraClearance } from './cameraClearance'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

type Vector3Tuple =
  readonly [
    number,
    number,
    number,
  ]

export type ThreeRuntimeOptions = {
  onMotionQualitySupport?: (supported: boolean) => void

  background?:
    THREE.ColorRepresentation

  cameraPosition?:
    Vector3Tuple

  controlsTarget?:
    Vector3Tuple

  minDistance?: number

  maxDistance?: number
}

export type ThreeRuntime = {
  scene: THREE.Scene

  camera:
    THREE.PerspectiveCamera

  renderer:
    THREE.WebGLRenderer

  controls:
    OrbitControls

  framing: ReturnType<typeof createFurnitureFraming>

  addCameraListener: (listener: () => void) => () => void

  addFrameListener: (listener: (deltaSeconds: number) => boolean | void) => () => void

  attachCameraObstacles: (provider: () => readonly THREE.Box3[]) => () => void

  invalidate: () => void

  setDetailRefinement: (enabled: boolean) => void
  setMotionQuality: (quality: MotionQuality) => void

  capturePng: () => Promise<Blob>

  dispose: () => void
}

// Preserve a 45° horizontal field on portrait viewports, where keeping only
// the vertical field would crop long tabletops. Camera position stays intact.
function cameraFieldOfView(aspect: number) {
  const halfAngle = THREE.MathUtils.degToRad(45) / 2
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfAngle) / Math.min(1, Math.max(aspect, 0.5))))
}

export function createThreeRuntime(
  container: HTMLDivElement,
  options: ThreeRuntimeOptions = {},
): ThreeRuntime {
  const {
    background = 0xeef0f3,

    cameraPosition = [
      1.8,
      1.4,
      2.2,
    ],

    controlsTarget = [
      0,
      0.45,
      0,
    ],

    minDistance = 1.2,

    maxDistance = 5,
  } = options

  /*
   * --------------------------------
   * SCENE
   * --------------------------------
   */

  const scene =
    new THREE.Scene()

  scene.background =
    new THREE.Color(
      background,
    )

  /*
   * --------------------------------
   * CAMERA
   * --------------------------------
   */

  const initialWidth =
    Math.max(
      container.clientWidth,
      1,
    )

  const initialHeight =
    Math.max(
      container.clientHeight,
      1,
    )

  const camera =
    new THREE.PerspectiveCamera(
      cameraFieldOfView(initialWidth / initialHeight),

      initialWidth /
        initialHeight,

      0.1,
      100,
    )

  camera.position.set(
    ...cameraPosition,
  )

  /*
   * --------------------------------
   * RENDERER
   * --------------------------------
   */

  const renderer =
    new THREE.WebGLRenderer({
      antialias: true,
    })

  // Compress bright highlights while retaining the finish's base colour.
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1

  renderer.setPixelRatio(
    Math.min(
      window.devicePixelRatio,
      2,
    ),
  )

  renderer.setSize(
    initialWidth,
    initialHeight,
  )

  renderer.shadowMap.enabled =
    true

  renderer.shadowMap.type =
    THREE.PCFShadowMap

  container.appendChild(
    renderer.domElement,
  )

  /*
   * --------------------------------
   * CONTROLS
   * --------------------------------
   */

  const controls =
    new OrbitControls(
      camera,
      renderer.domElement,
    )

  controls.enableDamping =
    true

  // Keep navigation above the floor; panning follows the horizontal plane.
  controls.maxPolarAngle = Math.PI / 2 - 0.04
  controls.screenSpacePanning = false

  controls.target.set(
    ...controlsTarget,
  )

  controls.minDistance =
    minDistance

  controls.maxDistance =
    maxDistance

  controls.update()

  /*
   * --------------------------------
   * RESIZE
   * --------------------------------
   */

  const clearance = createCameraClearance(camera, controls)
  const framing = createFurnitureFraming(camera, controls, clearance.reset)

  const debugParams = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null
  const rendering = createProgressiveRenderer(renderer, scene, camera, {
    motionSampling: debugParams?.get('motionAA') !== 'off',
  })
  // Opt-in local diagnostics only; no timer, overlay or saved configuration field.
  const debugWindow = window as Window & { furnitureRenderStats?: () => unknown }
  const readStats = () => {
    let visibleMeshes = 0, sourceBatches = 0, filteredReliefMeshes = 0
    scene.traverseVisible(node => {
      if (node instanceof THREE.Mesh) {
        visibleMeshes++
        if (node.name.endsWith('__SourceBatch')) sourceBatches++
        if (node.geometry.hasAttribute('facadeRelief')) filteredReliefMeshes++
      }
    })
    return { ...rendering.stats, visibleMeshes, sourceBatches, filteredReliefMeshes,
      geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
      drawingBuffer: [renderer.domElement.width, renderer.domElement.height],
    }
  }
  if (debugParams?.get('renderStats') === '1') debugWindow.furnitureRenderStats = readStats
  // DOM overlays need the final pose, after both orbit damping and obstacle correction.
  const cameraListeners = new Set<() => void>()
  let cameraDirty = false
  const cameraChanged = () => {
    cameraDirty = true
    rendering.invalidate(false)
  }
  controls.addEventListener('change', cameraChanged)
  const reportMotionSupport = () => options.onMotionQualitySupport?.(rendering.supportsMotionQuality())
  const contextRestored = () => {
    rendering.resize()
    reportMotionSupport()
  }
  renderer.domElement.addEventListener('webglcontextrestored', contextRestored)

  const resize =
    () => {
      const width =
        Math.max(
          container.clientWidth,
          1,
        )

      const height =
        Math.max(
          container.clientHeight,
          1,
        )

      camera.aspect =
        width / height
      camera.fov = cameraFieldOfView(camera.aspect)

      camera.updateProjectionMatrix()
      framing.resize()
      cameraDirty = true

      rendering.resize()
      renderer.setSize(
        width,
        height,
      )

      renderer.setPixelRatio(
        Math.min(
          window.devicePixelRatio,
          2,
        ),
      )
      reportMotionSupport()
    }

  const resizeObserver =
    new ResizeObserver(
      resize,
    )

  resizeObserver.observe(
    container,
  )

  /*
   * --------------------------------
   * RENDER LOOP
   * --------------------------------
   */

  const frameListeners = new Set<(deltaSeconds: number) => boolean | void>()
  const addFrameListener = (listener: (deltaSeconds: number) => boolean | void) => {
    frameListeners.add(listener)
    return () => { frameListeners.delete(listener) }
  }
  let lastFrameTime = performance.now()
  let animationFrameId = 0

  let disposed = false

  const animate =
    () => {
      if (disposed) {
        return
      }

      const now = performance.now()
      const deltaSeconds = Math.min(0.1, (now - lastFrameTime) / 1000)
      lastFrameTime = now
      frameListeners.forEach(listener => { if (listener(deltaSeconds)) rendering.invalidate() })
      controls.update()
      if (clearance.update()) cameraChanged()

      if (cameraDirty) {
        cameraDirty = false
        cameraListeners.forEach(listener => listener())
      }
      rendering.render(now)

      animationFrameId =
        requestAnimationFrame(
          animate,
        )
    }

  animate()

  /*
   * --------------------------------
   * CLEANUP
   * --------------------------------
   */

  const dispose =
    () => {
      if (disposed) {
        return
      }

      disposed = true
      frameListeners.clear()
      cameraListeners.clear()

      cancelAnimationFrame(
        animationFrameId,
      )

      resizeObserver.disconnect()

      controls.removeEventListener('change', cameraChanged)
      renderer.domElement.removeEventListener('webglcontextrestored', contextRestored)
      controls.dispose()
      rendering.dispose()
      if (debugWindow.furnitureRenderStats === readStats) delete debugWindow.furnitureRenderStats

      renderer.dispose()

      if (
        renderer.domElement
          .parentElement ===
        container
      ) {
        container.removeChild(
          renderer.domElement,
        )
      }
    }

  const capturePng = () => new Promise<Blob>((resolve, reject) => {
    if (disposed || renderer.getContext().isContextLost()) {
      reject(new Error('3D preview unavailable'))
      return
    }
    // Render and request the snapshot in the same task. No permanent
    // preserveDrawingBuffer cost, camera changes or UI layers in the image.
    try {
      if (clearance.update()) cameraChanged()
      rendering.prepareCapture()
      if (renderer.getContext().isContextLost()) throw new Error('3D preview unavailable')
      renderer.domElement.toBlob(blob => {
        if (blob && blob.size > 0) resolve(blob)
        else reject(new Error('PNG encoding failed'))
      }, 'image/png')
    } catch (error) { reject(error) }
  })

  return {
    capturePng,
    invalidate: () => rendering.invalidate(),
    setDetailRefinement: rendering.setEnabled,
    setMotionQuality: rendering.setMotionQuality,
    scene,
    camera,
    renderer,
    controls,
    framing,
    addCameraListener(listener) {
      cameraListeners.add(listener)
      return () => { cameraListeners.delete(listener) }
    },
    addFrameListener,
    attachCameraObstacles: clearance.attach,
    dispose,
  }
}
