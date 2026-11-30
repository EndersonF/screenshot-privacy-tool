import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { redactionAtPoint, rectFromPoints } from '../redaction'
import type { Point, Rect } from '../redaction'
import type { StatusTone } from '../components/Feedback'

type SelectionDrag = { pointerId: number; pointerType: string; start: Point; clientStart: Point }
type PanDrag = { pointerId: number; start: Point; scroll: Point }

function pointOnCanvas(event: PointerEvent<HTMLCanvasElement>): Point {
  const canvas = event.currentTarget
  const bounds = canvas.getBoundingClientRect()
  return {
    x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
    y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
  }
}

type UseCanvasInteractionOptions = {
  image: ImageBitmap | null
  moving: boolean
  appliedRedactions: Rect[]
  setSelection: (rect: Rect | null) => void
  setSelectedRedaction: (index: number | null) => void
  setMessage: (text: string, tone?: StatusTone) => void
}

export function useCanvasInteraction({
  image,
  moving,
  appliedRedactions,
  setSelection,
  setSelectedRedaction,
  setMessage,
}: UseCanvasInteractionOptions) {
  const selectionDrag = useRef<SelectionDrag | null>(null)
  const panDrag = useRef<PanDrag | null>(null)
  const captureTarget = useRef<HTMLElement | null>(null)
  const navigationTouches = useRef(new Set<number>())
  const activeTouches = useRef(new Set<number>())
  const touchGestureBlocked = useRef(false)
  const [gestureActive, setGestureActive] = useState(false)
  const [isDraggingSelection, setIsDraggingSelection] = useState(false)

  const cancelSelection = useCallback(() => {
    const drag = selectionDrag.current
    selectionDrag.current = null
    setIsDraggingSelection(false)
    if (drag) {
      if (captureTarget.current?.hasPointerCapture(drag.pointerId)) {
        captureTarget.current.releasePointerCapture(drag.pointerId)
      }
      captureTarget.current = null
    }
    setGestureActive(panDrag.current !== null || navigationTouches.current.size > 0)
    setSelection(null)
    setSelectedRedaction(null)
    setMessage('Seleção cancelada.')
  }, [setMessage, setSelectedRedaction, setSelection])

  const cancelActiveGesture = useCallback(() => {
    if (selectionDrag.current) cancelSelection()
    const pan = panDrag.current
    panDrag.current = null
    if (pan && captureTarget.current?.hasPointerCapture(pan.pointerId)) {
      captureTarget.current.releasePointerCapture(pan.pointerId)
    }
    captureTarget.current = null
    setIsDraggingSelection(false)
    setGestureActive(navigationTouches.current.size > 0)
  }, [cancelSelection])

  const resetInteraction = useCallback(() => {
    cancelActiveGesture()
    navigationTouches.current.clear()
    selectionDrag.current = null
    setIsDraggingSelection(false)
    setGestureActive(false)
  }, [cancelActiveGesture])

  useEffect(() => {
    // Rolar a página ou a área da imagem durante uma seleção muda sua geometria.
    // A navegação normal não redesenha o bitmap nem modifica uma seleção concluída.
    const onScroll = () => {
      if (selectionDrag.current) cancelSelection()
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [cancelSelection])

  useEffect(() => {
    const onTouchDown = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== 'touch') return
      activeTouches.current.add(event.pointerId)
      if (activeTouches.current.size > 1) {
        touchGestureBlocked.current = true
        if (selectionDrag.current?.pointerType === 'touch') cancelSelection()
      }
    }
    const onTouchEnd = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== 'touch') return
      activeTouches.current.delete(event.pointerId)
      if (activeTouches.current.size === 0) touchGestureBlocked.current = false
      // Em rolagem nativa, pointercancel acontece antes de levantar o dedo.
      if (event.type !== 'pointercancel') navigationTouches.current.delete(event.pointerId)
      if (!selectionDrag.current && !panDrag.current && navigationTouches.current.size === 0) {
        setGestureActive(false)
      }
    }
    const onNativeTouchEnd = (event: TouchEvent) => {
      if (event.touches.length > 0) return
      navigationTouches.current.clear()
      if (!selectionDrag.current && !panDrag.current) setGestureActive(false)
    }
    // Observa também contatos fora do canvas, inclusive após perda de captura.
    // O bloqueio só termina quando todos os contatos de toque saem.
    window.addEventListener('pointerdown', onTouchDown, true)
    window.addEventListener('pointerup', onTouchEnd, true)
    window.addEventListener('pointercancel', onTouchEnd, true)
    window.addEventListener('touchend', onNativeTouchEnd, { capture: true, passive: true })
    window.addEventListener('touchcancel', onNativeTouchEnd, { capture: true, passive: true })
    return () => {
      window.removeEventListener('pointerdown', onTouchDown, true)
      window.removeEventListener('pointerup', onTouchEnd, true)
      window.removeEventListener('pointercancel', onTouchEnd, true)
      window.removeEventListener('touchend', onNativeTouchEnd, true)
      window.removeEventListener('touchcancel', onNativeTouchEnd, true)
    }
  }, [cancelSelection])

  useEffect(() => () => {
    const drag = selectionDrag.current ?? panDrag.current
    if (drag && captureTarget.current?.hasPointerCapture(drag.pointerId)) {
      captureTarget.current.releasePointerCapture(drag.pointerId)
    }
    captureTarget.current = null
    selectionDrag.current = null
    panDrag.current = null
    navigationTouches.current.clear()
  }, [])

  const onPointerDown = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    if (!image || moving || event.button !== 0 || selectionDrag.current || touchGestureBlocked.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    captureTarget.current = event.currentTarget
    setGestureActive(true)
    setIsDraggingSelection(true)
    selectionDrag.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      start: pointOnCanvas(event),
      clientStart: { x: event.clientX, y: event.clientY },
    }
    setSelection(null)
    setSelectedRedaction(null)
  }, [image, moving, setSelectedRedaction, setSelection])

  const onPointerMove = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    const drag = selectionDrag.current
    if (!image || !drag || drag.pointerId !== event.pointerId) return
    setSelection(rectFromPoints(drag.start, pointOnCanvas(event), image.width, image.height))
  }, [image, setSelection])

  const onPointerUp = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    const drag = selectionDrag.current
    if (!image || !drag || drag.pointerId !== event.pointerId) return
    selectionDrag.current = null
    setIsDraggingSelection(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    captureTarget.current = null
    setGestureActive(false)
    const isClick = Math.hypot(event.clientX - drag.clientStart.x, event.clientY - drag.clientStart.y) < 4
    if (isClick) {
      const index = redactionAtPoint(appliedRedactions, pointOnCanvas(event))
      setSelection(null)
      setSelectedRedaction(index)
      if (index !== null) setMessage('Ocultação selecionada. Use “Remover ocultação” para removê-la.')
      return
    }
    const rect = rectFromPoints(drag.start, pointOnCanvas(event), image.width, image.height)
    setSelection(rect)
    if (rect) setMessage('Região marcada.')
  }, [appliedRedactions, image, setMessage, setSelectedRedaction, setSelection])

  const onPointerCancel = useCallback((event: PointerEvent<HTMLCanvasElement>) => {
    // pointerup já encerrou o arraste antes da perda normal de captura.
    if (selectionDrag.current?.pointerId !== event.pointerId) return
    cancelSelection()
  }, [cancelSelection])

  const onPanDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (!moving || event.button !== 0 || panDrag.current) return
    const viewport = event.currentTarget
    const bounds = viewport.getBoundingClientRect()
    // Deixa as barras de rolagem nativas disponíveis também para o mouse.
    if (event.clientX >= bounds.left + viewport.clientLeft + viewport.clientWidth
      || event.clientY >= bounds.top + viewport.clientTop + viewport.clientHeight) return
    if (event.pointerType === 'touch') {
      // No modo mover, o navegador controla a rolagem com um dedo.
      // Não capturamos nem bloqueamos esse gesto nativo.
      navigationTouches.current.add(event.pointerId)
      setGestureActive(true)
      return
    }
    event.preventDefault()
    viewport.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    captureTarget.current = event.currentTarget
    panDrag.current = {
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      scroll: { x: event.currentTarget.scrollLeft, y: event.currentTarget.scrollTop },
    }
    setGestureActive(true)
  }, [moving])

  const onPanMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const drag = panDrag.current
    if (!drag || drag.pointerId !== event.pointerId) return
    event.currentTarget.scrollLeft = drag.scroll.x + drag.start.x - event.clientX
    event.currentTarget.scrollTop = drag.scroll.y + drag.start.y - event.clientY
  }, [])

  const onPanEnd = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch' || event.type === 'pointerup') {
      navigationTouches.current.delete(event.pointerId)
    }
    if (panDrag.current?.pointerId === event.pointerId) {
      panDrag.current = null
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
      captureTarget.current = null
    }
    if (!selectionDrag.current && !panDrag.current && navigationTouches.current.size === 0) {
      setGestureActive(false)
    }
  }, [])

  const viewAction = useCallback((action: () => void) => {
    if (!selectionDrag.current && !panDrag.current && navigationTouches.current.size === 0) {
      action()
    }
  }, [])

  const hasActiveSelectionDrag = useCallback(() => selectionDrag.current !== null, [])

  return {
    gestureActive,
    isDraggingSelection,
    hasActiveSelectionDrag,
    cancelSelection,
    cancelActiveGesture,
    resetInteraction,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPanDown,
    onPanMove,
    onPanEnd,
    viewAction,
  }
}
