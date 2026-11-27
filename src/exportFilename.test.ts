import { describe, expect, it } from 'vitest'
import { buildProtectedFilename } from './exportFilename'

describe('buildProtectedFilename', () => {
  const fixedDate = new Date(2026, 9, 27, 14, 5) // 2026-10-27 14:05 (horário local)

  it('adiciona o sufixo -protegido.png preservando o nome original do arquivo', () => {
    expect(buildProtectedFilename('fatura-abril.jpg', fixedDate)).toBe('fatura-abril-protegido.png')
    expect(buildProtectedFilename('synthetic.png', fixedDate)).toBe('synthetic-protegido.png')
    expect(buildProtectedFilename('comprovante pix 2026.webp', fixedDate)).toBe('comprovante-pix-2026-protegido.png')
  })

  it('evita duplicar o sufixo -protegido quando reexportando um arquivo já protegido', () => {
    expect(buildProtectedFilename('fatura-protegido.png', fixedDate)).toBe('fatura-protegido.png')
  })

  it('sanitiza caminhos e caracteres inválidos no nome do arquivo', () => {
    expect(buildProtectedFilename('C:\\fakepath\\meu:print?.png', fixedDate)).toBe('meu-print-protegido.png')
  })

  it('usa timestamp tampei-AAAAMMDD-HHMM.png para colagens ou nomes genéricos', () => {
    expect(buildProtectedFilename(null, fixedDate)).toBe('tampei-20261027-1405.png')
    expect(buildProtectedFilename('', fixedDate)).toBe('tampei-20261027-1405.png')
    expect(buildProtectedFilename('image.png', fixedDate)).toBe('tampei-20261027-1405.png')
    expect(buildProtectedFilename('blob', fixedDate)).toBe('tampei-20261027-1405.png')
    expect(buildProtectedFilename('screenshot.png', fixedDate)).toBe('tampei-20261027-1405.png')
  })
})
