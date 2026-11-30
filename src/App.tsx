import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { ImageUp, Lock } from 'lucide-react'
import {
  applyRedaction,
  emptyHistory,
  redo,
  removeRedaction,
  renderImage,
  undo,
} from './redaction'
import type { History, Rect } from './redaction'
import { buildProtectedFilename } from './exportFilename'
import { ConfirmationDialog } from './components/ConfirmationDialog'
import type { PendingAction } from './components/ConfirmationDialog'
import { EditorToolbar } from './components/EditorToolbar'
import { EmptyState } from './components/EmptyState'
import { Feedback } from './components/Feedback'
import { PublicInformation } from './components/PublicInformation'
import { PublicFooter, PublicHeader } from './components/PublicLayout'
import { SelectionPopover } from './components/SelectionPopover'
import { ZoomControls } from './components/ZoomControls'
import { useCanvasInteraction } from './hooks/useCanvasInteraction'
import { useEditorShortcuts } from './hooks/useEditorShortcuts'
import { useEditorStatus } from './hooks/useEditorStatus'
import { useImageExport } from './hooks/useImageExport'
import { useImageView } from './useImageView'

const MODIFIER_KEY = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent) ? '⌘' : 'Ctrl'
const OPENING_IMAGE_MESSAGE = 'Abrindo imagem…'

function isSupportedImage(file: File): boolean {
  return file.type.startsWith('image/') && file.type !== 'image/svg+xml'
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const chooseButtonRef = useRef<HTMLButtonElement>(null)
  const newImageButtonRef = useRef<HTMLButtonElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const loadSequence = useRef(0)

  const [image, setImage] = useState<ImageBitmap | null>(null)
  const [sourceName, setSourceName] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const [spacePanning, setSpacePanning] = useState(false)
  const [history, setHistory] = useState(emptyHistory)
  const historyRef = useRef(history)
  const [selection, setSelection] = useState<Rect | null>(null)
  const [selectedRedaction, setSelectedRedaction] = useState<number | null>(null)
  const [draggingFile, setDraggingFile] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const pendingActionRef = useRef<PendingAction | null>(null)

  const effectiveMoving = moving || spacePanning

  const {
    status,
    downloadHelpAvailable,
    setMessage,
    setExportMessage,
    clearDownloadHelp,
    resetStatus,
    snapshotStatus,
    restoreStatus,
  } = useEditorStatus()

  const {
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
  } = useCanvasInteraction({
    image,
    moving: effectiveMoving,
    appliedRedactions: history.applied,
    setSelection,
    setSelectedRedaction,
    setMessage,
  })

  const { canvasRef, viewportRef, scale, canZoomIn, canZoomOut, zoom, fit } = useImageView(image, cancelActiveGesture)

  const getDownloadFilename = useCallback(() => buildProtectedFilename(sourceName), [sourceName])

  const { invalidateExportSession, performCopy, performDownload } = useImageExport({
    image,
    redactions: history.applied,
    getDownloadFilename,
    setExportMessage,
  })

  const updateHistory = useCallback((update: (current: History) => History) => {
    const next = update(historyRef.current)
    historyRef.current = next
    setHistory(next)
  }, [])

  const showPendingAction = useCallback((action: PendingAction) => {
    loadSequence.current += 1
    pendingActionRef.current = action
    setPendingAction(action)
  }, [])

  const commitImage = useCallback((bitmap: ImageBitmap, nextSourceName: string | null) => {
    invalidateExportSession()
    resetInteraction()
    setImage(bitmap)
    setSourceName(nextSourceName)
    setMoving(false)
    setSpacePanning(false)
    updateHistory(emptyHistory)
    setSelection(null)
    setSelectedRedaction(null)
    setMessage('Arraste sobre a imagem para marcar o que deseja ocultar.')
  }, [invalidateExportSession, resetInteraction, setMessage, updateHistory])

  const clearEditor = useCallback(() => {
    invalidateExportSession()
    resetInteraction()
    loadSequence.current += 1
    setImage(null)
    setSourceName(null)
    setMoving(false)
    setSpacePanning(false)
    updateHistory(emptyHistory)
    setSelection(null)
    setSelectedRedaction(null)
    setDraggingFile(false)
    resetStatus()
  }, [invalidateExportSession, resetInteraction, resetStatus, updateHistory])

  const requestImage = useCallback(async (file: File) => {
    if (pendingActionRef.current) return
    if (!isSupportedImage(file)) {
      setMessage('Este arquivo não é uma imagem compatível. Arquivos SVG não são aceitos.', 'error')
      return
    }
    const request = ++loadSequence.current
    const previousStatus = snapshotStatus()
    setMessage(OPENING_IMAGE_MESSAGE)
    try {
      const bitmap = await createImageBitmap(file)
      if (request !== loadSequence.current || pendingActionRef.current) {
        bitmap.close()
        return
      }
      const nextSourceName = file.name || null
      if (historyRef.current.applied.length > 0) {
        returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        showPendingAction({ kind: 'replace', bitmap, sourceName: nextSourceName, previousStatus })
      } else {
        commitImage(bitmap, nextSourceName)
      }
    } catch {
      if (request === loadSequence.current) setMessage('Não foi possível abrir esta imagem.', 'error')
    }
  }, [commitImage, setMessage, showPendingAction, snapshotStatus])

  const onHide = useCallback(() => {
    if (!selection) return
    updateHistory((current) => applyRedaction(current, selection))
    setSelection(null)
    setSelectedRedaction(null)
    setMessage('Região ocultada.')
  }, [selection, setMessage, updateHistory])

  const onRemove = useCallback(() => {
    if (selectedRedaction === null) return
    updateHistory((current) => removeRedaction(current, selectedRedaction))
    setSelectedRedaction(null)
    setMessage('Ocultação removida. Você pode desfazer esta ação.')
  }, [selectedRedaction, setMessage, updateHistory])

  const onUndo = useCallback(() => {
    updateHistory(undo)
    setSelectedRedaction(null)
    setMessage('Última edição desfeita.')
  }, [setMessage, updateHistory])

  const onRedo = useCallback(() => {
    updateHistory(redo)
    setSelectedRedaction(null)
    setMessage('Edição refeita.')
  }, [setMessage, updateHistory])

  const hasSelectionOrDrag = useCallback(
    () => hasActiveSelectionDrag() || selection !== null || selectedRedaction !== null,
    [hasActiveSelectionDrag, selection, selectedRedaction],
  )

  useEditorShortcuts({
    enabled: image !== null && pendingAction === null,
    canHide: selection !== null,
    canRemove: selectedRedaction !== null,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    hasSelectionOrDrag,
    onHide,
    onRemove,
    onUndo,
    onRedo,
    onCancelSelection: cancelSelection,
    onSpacePanChange: setSpacePanning,
  })

  useEffect(() => {
    const viewport = viewportRef.current
    if (!image || !viewport) return
    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return
      event.preventDefault()
      if (event.deltaY === 0) return
      viewAction(() => zoom(event.deltaY < 0 ? 1 : -1, { x: event.clientX, y: event.clientY }))
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
  }, [image, viewportRef, viewAction, zoom])

  const cancelPendingAction = () => {
    const action = pendingActionRef.current
    if (action?.kind === 'replace') {
      action.bitmap.close()
      restoreStatus(action.previousStatus, OPENING_IMAGE_MESSAGE)
    }
    pendingActionRef.current = null
    setPendingAction(null)
    window.requestAnimationFrame(() => {
      const previous = returnFocusRef.current
      if (previous?.isConnected && previous !== document.body) previous.focus()
      else newImageButtonRef.current?.focus()
    })
  }

  const confirmPendingAction = () => {
    const action = pendingActionRef.current
    if (!action) return
    pendingActionRef.current = null
    setPendingAction(null)
    if (action.kind === 'new') {
      clearEditor()
      window.requestAnimationFrame(() => chooseButtonRef.current?.focus())
    } else if (action.kind === 'replace') {
      commitImage(action.bitmap, action.sourceName)
      window.requestAnimationFrame(() => newImageButtonRef.current?.focus())
    } else {
      if (action.format === 'copy') void performCopy()
      else void performDownload()
      window.requestAnimationFrame(() => returnFocusRef.current?.focus())
    }
  }

  const onNewImage = () => {
    if (historyRef.current.applied.length === 0) {
      clearEditor()
      window.requestAnimationFrame(() => chooseButtonRef.current?.focus())
      return
    }
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    showPendingAction({ kind: 'new' })
  }

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) void requestImage(file)
  }

  const onTrySampleImage = useCallback(async () => {
    if (pendingActionRef.current) return
    const request = ++loadSequence.current
    const previousStatus = snapshotStatus()
    setMessage(OPENING_IMAGE_MESSAGE)
    try {
      // Carrega via <img> (img-src 'self') em vez de fetch() para manter connect-src 'none' em produção.
      const sample = new Image()
      sample.src = '/demo-original.png'
      await sample.decode()
      const bitmap = await createImageBitmap(sample)
      if (request !== loadSequence.current || pendingActionRef.current) {
        bitmap.close()
        return
      }
      commitImage(bitmap, 'exemplo-conversa.png')
    } catch {
      if (request === loadSequence.current) {
        restoreStatus(previousStatus, OPENING_IMAGE_MESSAGE)
        setMessage('Não foi possível abrir a imagem de exemplo.', 'error')
      }
    }
  }, [commitImage, restoreStatus, setMessage, snapshotStatus])

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const item = Array.from(event.clipboardData?.items ?? []).find(
        (candidate) => candidate.kind === 'file' && candidate.type.startsWith('image/'),
      )
      const file = item?.getAsFile()
      if (!file) return
      event.preventDefault()
      void requestImage(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [requestImage])

  useEffect(() => () => {
    loadSequence.current += 1
    const action = pendingActionRef.current
    if (action?.kind === 'replace') action.bitmap.close()
  }, [])

  useEffect(() => () => { image?.close() }, [image])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image) return

    try {
      renderImage(canvas, image, history.applied)
      if (selectedRedaction !== null) {
        const rect = history.applied[selectedRedaction]
        const context = canvas.getContext('2d')
        if (rect && context) {
          const displayWidth = canvas.getBoundingClientRect().width
          const strokeScale = displayWidth > 0 ? canvas.width / displayWidth : 1
          context.save()
          context.strokeStyle = '#ffffff'
          context.lineWidth = 3 * strokeScale
          context.strokeRect(rect.x, rect.y, rect.width, rect.height)
          context.strokeStyle = '#0071e3'
          context.lineWidth = 1.5 * strokeScale
          context.strokeRect(rect.x, rect.y, rect.width, rect.height)
          context.restore()
        }
      }
      if (selection) {
        const context = canvas.getContext('2d')
        if (!context) return
        // Indicação visual da seleção pendente: existe só no canvas da tela,
        // nunca na exportação, que usa um canvas separado em exportPng.
        const displayWidth = canvas.getBoundingClientRect().width
        const strokeScale = displayWidth > 0 ? canvas.width / displayWidth : 1
        const { x, y, width, height } = selection
        context.save()
        context.fillStyle = 'rgba(0, 113, 227, 0.14)'
        context.fillRect(x, y, width, height)
        context.strokeStyle = 'rgba(255, 255, 255, 0.95)'
        context.lineWidth = 3 * strokeScale
        context.strokeRect(x, y, width, height)
        context.strokeStyle = '#0071e3'
        context.lineWidth = 1.5 * strokeScale
        context.setLineDash([6 * strokeScale, 4 * strokeScale])
        context.strokeRect(x, y, width, height)
        context.restore()
      }
    } catch {
      setMessage('Não foi possível exibir a imagem neste navegador.', 'error')
    }
  }, [image, history.applied, selection, selectedRedaction, scale, canvasRef, setMessage])

  const onDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setDraggingFile(true)
  }

  const onDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node)) setDraggingFile(false)
  }

  const onDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setDraggingFile(false)
    const file = Array.from(event.dataTransfer.files).find(isSupportedImage)
    if (file) void requestImage(file)
    else setMessage('Solte um arquivo de imagem compatível. Arquivos SVG não são aceitos.', 'error')
  }

  const onCopy = () => {
    if (!image) return
    clearDownloadHelp()
    if (history.applied.length === 0) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      showPendingAction({ kind: 'export', format: 'copy' })
    } else {
      void performCopy()
    }
  }

  const onDownload = () => {
    if (!image) return
    if (history.applied.length === 0) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      showPendingAction({ kind: 'export', format: 'download' })
    } else {
      void performDownload()
    }
  }

  const popoverRect = selection ?? (selectedRedaction !== null ? history.applied[selectedRedaction] ?? null : null)
  const popoverMode = selection ? 'pending' : selectedRedaction !== null ? 'applied' : null
  const popoverVisible = !gestureActive && !isDraggingSelection && !effectiveMoving && pendingAction === null && popoverRect !== null

  return (
    <div className="app" onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={onFileChange} />
      {/* Região de anúncio permanente: não é desmontada ao trocar de estado. */}
      <p className="sr-only" role="status" aria-live="polite">{status.text}</p>

      {image ? (
        <>
          <EditorToolbar
            canHide={selection !== null}
            canRemove={selectedRedaction !== null}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            hasRedactions={history.applied.length > 0}
            moving={moving}
            modifierKey={MODIFIER_KEY}
            onHide={onHide}
            onRemove={onRemove}
            onUndo={onUndo}
            onRedo={onRedo}
            onCopy={onCopy}
            onDownload={onDownload}
            onNewImage={onNewImage}
            newImageButtonRef={newImageButtonRef}
            exportStatus={status.scope === 'export' ? status : null}
            downloadHelpAvailable={downloadHelpAvailable}
          />

          <main className="workspace">
            <h1 className="sr-only">Editar screenshot</h1>
            <ZoomControls
              scale={scale}
              moving={moving}
              busy={gestureActive}
              canZoomIn={canZoomIn}
              canZoomOut={canZoomOut}
              modifierKey={MODIFIER_KEY}
              onZoomIn={() => viewAction(() => zoom(1))}
              onZoomOut={() => viewAction(() => zoom(-1))}
              onFit={() => viewAction(fit)}
              onToggleMoving={() => viewAction(() => setMoving((current) => !current))}
            />
            <div ref={stageRef} className="stage">
              <div
                ref={viewportRef}
                className={`image-viewport${effectiveMoving ? ' image-viewport--moving' : ''}${gestureActive && effectiveMoving ? ' image-viewport--dragging' : ''}`}
                role="region"
                aria-label="Visualização da imagem"
                aria-describedby="view-mode-hint"
                tabIndex={0}
                onPointerDown={onPanDown}
                onPointerMove={onPanMove}
                onPointerUp={onPanEnd}
                onPointerCancel={onPanEnd}
                onLostPointerCapture={onPanEnd}
              >
                <div className="image-content">
                  <canvas
                    ref={canvasRef}
                    className="editor-canvas"
                    width={image.width}
                    height={image.height}
                    aria-label={effectiveMoving ? 'Screenshot; modo mover imagem' : 'Screenshot; arraste para selecionar a região a ocultar'}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerCancel}
                    onLostPointerCapture={onPointerCancel}
                  />
                </div>
              </div>
              <SelectionPopover
                stageRef={stageRef}
                viewportRef={viewportRef}
                canvasRef={canvasRef}
                rect={popoverRect}
                mode={popoverMode}
                scale={scale}
                visible={popoverVisible}
                onHide={onHide}
                onCancel={cancelSelection}
                onRemove={onRemove}
              />
            </div>
            {draggingFile && (
              <div className="drop-overlay" aria-hidden="true">
                <span className="drop-overlay__content">
                  <ImageUp size={20} strokeWidth={2} />
                  Solte para substituir a imagem atual
                </span>
              </div>
            )}
          </main>

          <footer className="statusbar">
            <div className="statusbar__feedback">
              {/* O retorno da exportação é exibido somente na toolbar, sem duplicação. */}
              {status.scope !== 'export' && <Feedback status={status} />}
            </div>
            <span className="statusbar__meta">
              <span className="statusbar__desktop-hint">Cole ou arraste outra imagem para trocar</span>
              <span className="statusbar__item">
                <Lock size={13} strokeWidth={2} aria-hidden="true" />
                Processado localmente
              </span>
            </span>
          </footer>
        </>
      ) : (
        <>
          <PublicHeader />
          <main className="empty-main">
            <EmptyState
              isDragging={draggingFile}
              status={status}
              modifierKey={MODIFIER_KEY}
              onChooseFile={() => fileInputRef.current?.click()}
              onTrySample={() => void onTrySampleImage()}
              chooseButtonRef={chooseButtonRef}
            />
            <PublicInformation />
          </main>
          <PublicFooter />
        </>
      )}

      <ConfirmationDialog
        action={pendingAction}
        onCancel={cancelPendingAction}
        onConfirm={confirmPendingAction}
      />
    </div>
  )
}
