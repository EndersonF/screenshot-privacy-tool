import { useEffect } from 'react'

type UseEditorShortcutsOptions = {
  enabled: boolean
  canHide: boolean
  canRemove: boolean
  canUndo: boolean
  canRedo: boolean
  hasSelectionOrDrag: () => boolean
  onHide: () => void
  onRemove: () => void
  onUndo: () => void
  onRedo: () => void
  onCancelSelection: () => void
  onSpacePanChange: (active: boolean) => void
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.closest('input, textarea, select, [contenteditable="true"]') !== null
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.closest('button, a, summary, input, textarea, select, [contenteditable="true"], [role="button"]') !== null
}

export function useEditorShortcuts({
  enabled,
  canHide,
  canRemove,
  canUndo,
  canRedo,
  hasSelectionOrDrag,
  onHide,
  onRemove,
  onUndo,
  onRedo,
  onCancelSelection,
  onSpacePanChange,
}: UseEditorShortcutsOptions) {
  useEffect(() => {
    if (!enabled) {
      onSpacePanChange(false)
      return
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!hasSelectionOrDrag()) return
        event.preventDefault()
        onCancelSelection()
        return
      }

      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        if (isEditableTarget(event.target)) return
        const key = event.key.toLowerCase()
        if (key === 'z' && !event.shiftKey) {
          event.preventDefault()
          if (canUndo) onUndo()
          return
        }
        if ((key === 'y' && !event.shiftKey) || (key === 'z' && event.shiftKey)) {
          event.preventDefault()
          if (canRedo) onRedo()
          return
        }
        return
      }

      if (event.altKey) return

      if (event.key === 'Enter' && !event.shiftKey) {
        if (canHide && !isInteractiveTarget(event.target)) {
          event.preventDefault()
          onHide()
        }
        return
      }

      if ((event.key === 'Delete' || event.key === 'Backspace') && !event.shiftKey) {
        if (canRemove && !isEditableTarget(event.target)) {
          event.preventDefault()
          onRemove()
        }
        return
      }

      if ((event.code === 'Space' || event.key === ' ') && !event.shiftKey) {
        if (isInteractiveTarget(event.target)) return
        event.preventDefault()
        if (!event.repeat) onSpacePanChange(true)
      }
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.key === ' ') {
        onSpacePanChange(false)
      }
    }

    const onBlur = () => {
      onSpacePanChange(false)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      onSpacePanChange(false)
    }
  }, [
    enabled,
    canHide,
    canRemove,
    canUndo,
    canRedo,
    hasSelectionOrDrag,
    onHide,
    onRemove,
    onUndo,
    onRedo,
    onCancelSelection,
    onSpacePanChange,
  ])
}
