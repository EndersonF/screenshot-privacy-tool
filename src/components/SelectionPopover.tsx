import { useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { EyeOff, Trash2, X } from 'lucide-react'
import type { Rect } from '../redaction'

type SelectionPopoverProps = {
  stageRef: RefObject<HTMLDivElement | null>
  viewportRef: RefObject<HTMLDivElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  rect: Rect | null
  mode: 'pending' | 'applied' | null
  scale: number
  visible: boolean
  onHide: () => void
  onCancel: () => void
  onRemove: () => void
}

type PopoverPosition = {
  left: number
  top: number
}

const GAP = 10
const EDGE_MARGIN = 8

export function SelectionPopover({
  stageRef,
  viewportRef,
  canvasRef,
  rect,
  mode,
  scale,
  visible,
  onHide,
  onCancel,
  onRemove,
}: SelectionPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<PopoverPosition | null>(null)

  useLayoutEffect(() => {
    const stage = stageRef.current
    const viewport = viewportRef.current
    const canvas = canvasRef.current
    const popover = popoverRef.current
    if (!visible || !rect || !mode || !stage || !viewport || !canvas || !popover) {
      setPosition(null)
      return
    }

    const update = () => {
      const stageBounds = stage.getBoundingClientRect()
      const canvasBounds = canvas.getBoundingClientRect()
      if (stageBounds.width <= 0 || stageBounds.height <= 0 || canvasBounds.width <= 0 || canvas.width <= 0) {
        setPosition(null)
        return
      }

      const popWidth = popover.offsetWidth
      const popHeight = popover.offsetHeight
      const scaleX = canvasBounds.width / canvas.width
      const scaleY = canvasBounds.height / canvas.height

      const rectLeft = canvasBounds.left - stageBounds.left + rect.x * scaleX
      const rectTop = canvasBounds.top - stageBounds.top + rect.y * scaleY
      const rectWidth = rect.width * scaleX
      const rectHeight = rect.height * scaleY

      // Oculta o popover se o retângulo estiver completamente fora da área visível do stage.
      if (
        rectLeft + rectWidth < 0
        || rectLeft > stageBounds.width
        || rectTop + rectHeight < 0
        || rectTop > stageBounds.height
      ) {
        setPosition(null)
        return
      }

      const preferredLeft = rectLeft + rectWidth / 2 - popWidth / 2
      const maxLeft = Math.max(EDGE_MARGIN, stageBounds.width - popWidth - EDGE_MARGIN)
      const left = Math.max(EDGE_MARGIN, Math.min(maxLeft, preferredLeft))

      const belowTop = rectTop + rectHeight + GAP
      const aboveTop = rectTop - popHeight - GAP
      const maxTop = Math.max(EDGE_MARGIN, stageBounds.height - popHeight - EDGE_MARGIN)
      let top: number
      if (belowTop + popHeight <= stageBounds.height - EDGE_MARGIN) {
        top = belowTop
      } else if (aboveTop >= EDGE_MARGIN) {
        top = aboveTop
      } else {
        top = Math.max(EDGE_MARGIN, Math.min(maxTop, belowTop))
      }

      setPosition({ left: Math.round(left), top: Math.round(top) })
    }

    update()
    viewport.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    const observer = new ResizeObserver(update)
    observer.observe(stage)
    return () => {
      viewport.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [stageRef, viewportRef, canvasRef, rect, mode, scale, visible])

  if (!visible || !rect || !mode) return null

  return (
    <div
      ref={popoverRef}
      className="selection-popover"
      role="group"
      aria-label={mode === 'pending' ? 'Ações da seleção' : 'Ações da ocultação'}
      style={
        position
          ? { left: `${position.left}px`, top: `${position.top}px` }
          : { left: '8px', top: '8px', visibility: 'hidden' }
      }
      onPointerDown={(event) => event.stopPropagation()}
    >
      {mode === 'pending' ? (
        <>
          <button
            type="button"
            className="btn btn--confirm selection-popover__btn"
            aria-label="Ocultar seleção atual"
            title="Ocultar seleção atual (Enter)"
            onClick={onHide}
          >
            <EyeOff size={14} strokeWidth={2.2} aria-hidden="true" />
            Ocultar
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--icon selection-popover__close"
            aria-label="Descartar seleção"
            title="Descartar seleção (Esc)"
            onClick={onCancel}
          >
            <X size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </>
      ) : (
        <button
          type="button"
          className="btn btn--ghost selection-popover__btn"
          aria-label="Remover esta ocultação"
          title="Remover esta ocultação (Delete)"
          onClick={onRemove}
        >
          <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
          Remover
        </button>
      )}
    </div>
  )
}
