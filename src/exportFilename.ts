const GENERIC_NAMES = new Set(['', 'image', 'blob', 'clipboard', 'pasted-image', 'screenshot'])

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function timestampFilename(now: Date): string {
  const year = now.getFullYear()
  const month = pad2(now.getMonth() + 1)
  const day = pad2(now.getDate())
  const hours = pad2(now.getHours())
  const minutes = pad2(now.getMinutes())
  return `tampei-${year}${month}${day}-${hours}${minutes}.png`
}

function sanitizeBaseName(sourceName: string): string {
  const fileName = sourceName.split(/[\\/]/).pop() ?? ''
  const withoutExt = fileName.replace(/\.[a-z0-9]{1,8}$/i, '')
  const withoutSuffix = withoutExt.replace(/-protegido$/i, '')
  return withoutSuffix
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80)
}

/**
 * Gera um nome de arquivo previsível para o PNG exportado:
 * - arquivos com nome próprio -> `<nome>-protegido.png`
 * - prints colados ou nomes genéricos -> `tampei-AAAAMMDD-HHMM.png`
 */
export function buildProtectedFilename(sourceName?: string | null, now = new Date()): string {
  if (!sourceName) return timestampFilename(now)
  const base = sanitizeBaseName(sourceName)
  if (!base || GENERIC_NAMES.has(base.toLowerCase())) {
    return timestampFilename(now)
  }
  return `${base}-protegido.png`
}
