import { ImagePlus, Lock } from 'lucide-react'
import type { MouseEvent, RefObject } from 'react'
import { Feedback } from './Feedback'
import type { Status } from './Feedback'

type EmptyStateProps = {
  isDragging: boolean
  status: Status
  modifierKey: string
  onChooseFile: () => void
  onTrySample: () => void
  chooseButtonRef: RefObject<HTMLButtonElement | null>
}

export function EmptyState({
  isDragging,
  status,
  modifierKey,
  onChooseFile,
  onTrySample,
  chooseButtonRef,
}: EmptyStateProps) {
  const onDropzoneClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button, a')) return
    onChooseFile()
  }

  return (
    <div className="empty">
      <div className="empty__inner">
        <h1 className="empty__title">
          Proteja{' '}
          <span className="hero-selection">
            seu print
            <span className="hero-selection__handles" aria-hidden="true" />
            <svg
              className="hero-selection__cursor"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M5.5 3.2L18.4 13.6L12.3 14.3L15.1 20.1L12.5 21.3L9.8 15.5L5.5 19.4V3.2Z"
                fill="#141416"
                stroke="#ffffff"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </svg>
          </span>{' '}
          antes de compartilhar
        </h1>
        <p className="empty__subtitle">
          Coloque tarjas sólidas para esconder dados pessoais em imagens e screenshots. Depois, copie ou baixe o resultado.
        </p>

        <section
          className={`dropzone${isDragging ? ' dropzone--active' : ''}`}
          aria-label="Área para colar ou arrastar uma imagem"
          onClick={onDropzoneClick}
        >
          <span className="dropzone__icon" aria-hidden="true">
            <ImagePlus size={26} strokeWidth={1.6} />
          </span>
          {isDragging ? (
            <p className="dropzone__title">Solte a imagem para começar</p>
          ) : (
            <>
              <p className="dropzone__title dropzone__title--desktop">
                Cole um screenshot com <span className="dropzone__shortcut"><kbd>{modifierKey}</kbd> <kbd>V</kbd></span>
              </p>
              <p className="dropzone__hint dropzone__hint--desktop">ou arraste uma imagem para esta área</p>
              <p className="dropzone__title dropzone__title--mobile">Escolha um print ou imagem</p>
              <p className="dropzone__hint dropzone__hint--mobile">Selecione da galeria ou dos arquivos do aparelho</p>
            </>
          )}
          <button
            ref={chooseButtonRef}
            type="button"
            className="btn btn--primary dropzone__choose"
            onClick={onChooseFile}
          >
            Escolher arquivo
          </button>
          <p className="dropzone__meta">
            <span>PNG, JPG ou WebP</span>
            <span className="dropzone__meta-sep" aria-hidden="true">·</span>
            <button type="button" className="link-button dropzone__sample" onClick={onTrySample}>
              Testar com imagem de exemplo
            </button>
          </p>
          <Feedback status={status} className="dropzone__feedback" />
        </section>

        <p className="privacy-note">
          <Lock size={14} strokeWidth={2} aria-hidden="true" />
          Processado localmente. Nenhum screenshot é enviado para a aplicação.
        </p>
      </div>
    </div>
  )
}
