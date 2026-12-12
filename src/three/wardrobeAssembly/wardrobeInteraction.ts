import type { Object3D } from 'three'
import type { FurnitureMotion } from '../furniture/furnitureMotion'

export type ModulePicker = { current: ((id: string) => void) | null }

// Use the same nearest hit and tap/drag rules as ordinary door and drawer clicks.
// Distinct IDs also cancel a pending tap if Escape changes modes before pointerup.
const PREFIX = 'module:'
export function wardrobeInteraction(
  motion: Pick<FurnitureMotion, 'findPart' | 'toggle'>,
  picker: ModulePicker,
) {
  return {
    findPart(object: Object3D) {
      if (!picker.current) return motion.findPart(object)
      const id = object.userData.sectionId
      return typeof id === 'string' ? PREFIX + id : null
    },
    toggle(id: string) {
      if (id.startsWith(PREFIX)) picker.current?.(id.slice(PREFIX.length))
      else if (!picker.current) motion.toggle(id)
    },
  }
}
