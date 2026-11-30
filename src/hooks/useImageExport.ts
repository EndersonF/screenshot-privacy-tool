import { useCallback, useEffect, useRef } from 'react'
import { exportPng } from '../redaction'
import type { Rect } from '../redaction'
import type { StatusTone } from '../components/Feedback'

type UseImageExportOptions = {
  image: ImageBitmap | null
  redactions: Rect[]
  getDownloadFilename?: () => string
  setExportMessage: (text: string, tone: StatusTone, downloadRequested?: boolean) => void
}

export function useImageExport({
  image,
  redactions,
  getDownloadFilename,
  setExportMessage,
}: UseImageExportOptions) {
  const exportSession = useRef(0)

  const invalidateExportSession = useCallback(() => {
    exportSession.current += 1
  }, [])

  useEffect(() => () => {
    exportSession.current += 1
  }, [])

  const performCopy = useCallback(async () => {
    if (!image) return
    const session = exportSession.current
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      setExportMessage('Este navegador não permite copiar imagens aqui. Use “Baixar PNG”.', 'error')
      return
    }
    try {
      const png = exportPng(image, redactions)
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      // A solicitação nativa já foi feita; uma sessão antiga não atualiza a UI.
      if (session !== exportSession.current) return
      setExportMessage(
        redactions.length > 0 ? 'Imagem com ocultações copiada.' : 'Imagem copiada sem ocultações.',
        'success',
      )
    } catch {
      if (session !== exportSession.current) return
      setExportMessage(
        'Não foi possível copiar. Verifique a permissão da área de transferência ou use “Baixar PNG”.',
        'error',
      )
    }
  }, [image, redactions, setExportMessage])

  const performDownload = useCallback(async () => {
    if (!image) return
    const session = exportSession.current
    let png: Blob
    try {
      png = await exportPng(image, redactions)
    } catch {
      if (session !== exportSession.current) return
      setExportMessage('Não foi possível gerar o PNG desta imagem.', 'error')
      return
    }

    if (session !== exportSession.current) return

    let url: string | null = null
    let link: HTMLAnchorElement | null = null
    try {
      url = URL.createObjectURL(png)
      link = document.createElement('a')
      link.href = url
      link.download = getDownloadFilename ? getDownloadFilename() : 'screenshot-protegido.png'
      document.body.append(link)
      link.click()
      setExportMessage(
        redactions.length > 0
          ? 'Download do PNG com ocultações solicitado ao navegador.'
          : 'Download do PNG sem ocultações solicitado ao navegador.',
        'success',
        true,
      )
    } catch {
      const canCopy = typeof navigator.clipboard?.write === 'function' && typeof ClipboardItem !== 'undefined'
      setExportMessage(
        canCopy
          ? 'Não foi possível solicitar o download. Tente novamente ou use “Copiar imagem protegida”.'
          : 'Não foi possível solicitar o download. Tente novamente.',
        'error',
      )
    } finally {
      link?.remove()
      if (url) {
        const completedUrl = url
        window.setTimeout(() => URL.revokeObjectURL(completedUrl), 1000)
      }
    }
  }, [image, redactions, getDownloadFilename, setExportMessage])

  return {
    invalidateExportSession,
    performCopy,
    performDownload,
  }
}
