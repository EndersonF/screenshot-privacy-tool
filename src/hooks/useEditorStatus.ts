import { useCallback, useEffect, useRef, useState } from 'react'
import type { Status, StatusTone } from '../components/Feedback'

export type StatusSnapshot = {
  status: Status
  downloadHelpAvailable: boolean
}

export function useEditorStatus() {
  const [status, setStatus] = useState<Status>({ text: '', tone: 'info' })
  const [downloadHelpAvailable, setDownloadHelpAvailable] = useState(false)
  const statusRef = useRef(status)
  const downloadHelpRef = useRef(downloadHelpAvailable)

  const commitState = useCallback((nextStatus: Status, nextDownloadHelp: boolean) => {
    statusRef.current = nextStatus
    downloadHelpRef.current = nextDownloadHelp
    setStatus(nextStatus)
    setDownloadHelpAvailable(nextDownloadHelp)
  }, [])

  const setMessage = useCallback((text: string, tone: StatusTone = 'info') => {
    commitState({ text, tone }, false)
  }, [commitState])

  // Retorno de copiar/baixar: aparece junto aos botões que o originaram.
  // Qualquer mensagem posterior do editor o substitui, como antes.
  const setExportMessage = useCallback((text: string, tone: StatusTone, downloadRequested = false) => {
    commitState({ text, tone, scope: 'export' }, downloadRequested)
  }, [commitState])

  const clearDownloadHelp = useCallback(() => {
    downloadHelpRef.current = false
    setDownloadHelpAvailable(false)
  }, [])

  const resetStatus = useCallback(() => {
    commitState({ text: '', tone: 'info' }, false)
  }, [commitState])

  const snapshotStatus = useCallback((): StatusSnapshot => ({
    status: statusRef.current,
    downloadHelpAvailable: downloadHelpRef.current,
  }), [])

  const restoreStatus = useCallback((snapshot: StatusSnapshot, expectedText?: string) => {
    if (expectedText !== undefined && statusRef.current.text !== expectedText) return
    commitState(snapshot.status, snapshot.downloadHelpAvailable)
  }, [commitState])

  useEffect(() => {
    if (status.scope !== 'export' || status.tone !== 'success') return
    const timer = window.setTimeout(() => {
      setStatus((current) => {
        if (current !== status) return current
        const next: Status = { text: '', tone: 'info' }
        statusRef.current = next
        return next
      })
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [status])

  return {
    status,
    downloadHelpAvailable,
    setMessage,
    setExportMessage,
    clearDownloadHelp,
    resetStatus,
    snapshotStatus,
    restoreStatus,
  }
}
