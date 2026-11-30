import { useEffect, useRef } from 'react'
import type { StatusSnapshot } from '../hooks/useEditorStatus'

export type PendingAction =
  | { kind: 'new' }
  | { kind: 'replace'; bitmap: ImageBitmap; sourceName: string | null; previousStatus: StatusSnapshot }
  | { kind: 'export'; format: 'copy' | 'download' }

type ConfirmationDialogProps = {
  action: PendingAction | null
  onCancel: () => void
  onConfirm: () => void
}

export function ConfirmationDialog({ action, onCancel, onConfirm }: ConfirmationDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cancelButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (action) {
      if (!dialog.open) dialog.showModal()
      cancelButtonRef.current?.focus()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [action])

  return (
    <dialog
      ref={dialogRef}
      className="confirmation-dialog"
      aria-labelledby="confirmation-title"
      aria-describedby="confirmation-description"
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
    >
      <h2 id="confirmation-title">
        {action?.kind === 'export' ? 'Revisar imagem antes de compartilhar' : 'Descartar edição?'}
      </h2>
      <p id="confirmation-description">
        {action?.kind === 'export'
          ? 'Esta imagem ainda não possui informações ocultadas. Deseja continuar mesmo assim?'
          : action?.kind === 'new'
            ? 'As tarjas aplicadas serão descartadas ao voltar para o início.'
            : 'As tarjas aplicadas serão descartadas ao substituir esta imagem.'}
      </p>
      <div className="confirmation-dialog__actions">
        <button ref={cancelButtonRef} type="button" className="btn btn--secondary" onClick={onCancel}>
          {action?.kind === 'export' ? 'Voltar à edição' : 'Cancelar'}
        </button>
        <button
          type="button"
          className={`btn ${action?.kind === 'export' ? 'btn--primary' : 'btn--danger'}`}
          onClick={onConfirm}
        >
          {action?.kind === 'export'
            ? 'Continuar mesmo assim'
            : action?.kind === 'new'
              ? 'Descartar e voltar'
              : 'Descartar e substituir'}
        </button>
      </div>
    </dialog>
  )
}
