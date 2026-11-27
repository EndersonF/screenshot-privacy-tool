import { describe, expect, it } from 'vitest'
import {
  applyRedaction,
  emptyHistory,
  redactionAtPoint,
  rectFromPoints,
  redo,
  removeRedaction,
  undo,
} from './redaction'

describe('rectFromPoints', () => {
  it('normaliza arraste invertido e faz clamp aos limites da imagem', () => {
    expect(rectFromPoints({ x: 120.4, y: 95.8 }, { x: -10, y: 10.2 }, 100, 80)).toEqual({
      x: 0,
      y: 10,
      width: 100,
      height: 70,
    })
  })

  it('retorna null quando a área resultante é vazia ou fora da imagem', () => {
    expect(rectFromPoints({ x: 10, y: 10 }, { x: 10, y: 40 }, 100, 80)).toBeNull()
    expect(rectFromPoints({ x: 10, y: 10 }, { x: 40, y: 10 }, 100, 80)).toBeNull()
    expect(rectFromPoints({ x: -20, y: -20 }, { x: -5, y: -5 }, 100, 80)).toBeNull()
    expect(rectFromPoints({ x: 110, y: 90 }, { x: 130, y: 120 }, 100, 80)).toBeNull()
  })

  it('arredonda para fora mantendo cobertura inteira de pixels', () => {
    expect(rectFromPoints({ x: 10.7, y: 20.9 }, { x: 15.1, y: 25.2 }, 100, 100)).toEqual({
      x: 10,
      y: 20,
      width: 6,
      height: 6,
    })
  })
})

describe('histórico de ocultações (apply, remove, undo, redo)', () => {
  const first = { x: 10, y: 10, width: 20, height: 20 }
  const second = { x: 40, y: 40, width: 30, height: 15 }
  const third = { x: 5, y: 50, width: 10, height: 10 }

  it('aplica, desfaz, refaz e limpa future ao aplicar nova edição após undo', () => {
    let history = emptyHistory()
    history = applyRedaction(history, first)
    history = applyRedaction(history, second)

    expect(history.applied).toEqual([first, second])
    expect(history.past).toHaveLength(2)
    expect(history.future).toEqual([])

    history = undo(history)
    expect(history.applied).toEqual([first])
    expect(history.future).toEqual([[first, second]])

    history = redo(history)
    expect(history.applied).toEqual([first, second])
    expect(history.future).toEqual([])

    history = undo(history)
    history = applyRedaction(history, third)
    expect(history.applied).toEqual([first, third])
    expect(history.future).toEqual([])
  })

  it('mantém o histórico inalterado em undo/redo vazios e índices inválidos de remoção', () => {
    const empty = emptyHistory()
    expect(undo(empty)).toBe(empty)
    expect(redo(empty)).toBe(empty)

    const withOne = applyRedaction(empty, first)
    expect(removeRedaction(withOne, -1)).toBe(withOne)
    expect(removeRedaction(withOne, 1)).toBe(withOne)
  })

  it('remove tarja por índice e permite desfazer/refazer a remoção', () => {
    let history = applyRedaction(applyRedaction(emptyHistory(), first), second)
    history = removeRedaction(history, 0)
    expect(history.applied).toEqual([second])

    history = undo(history)
    expect(history.applied).toEqual([first, second])

    history = redo(history)
    expect(history.applied).toEqual([second])
  })
})

describe('redactionAtPoint', () => {
  const bottom = { x: 10, y: 10, width: 50, height: 50 }
  const top = { x: 30, y: 30, width: 50, height: 50 }

  it('retorna a tarja aplicada mais recentemente em caso de sobreposição', () => {
    expect(redactionAtPoint([bottom, top], { x: 40, y: 40 })).toBe(1)
    expect(redactionAtPoint([bottom, top], { x: 15, y: 15 })).toBe(0)
    expect(redactionAtPoint([bottom, top], { x: 70, y: 70 })).toBe(1)
  })

  it('trata borda inicial como inclusiva e borda final como exclusiva', () => {
    expect(redactionAtPoint([bottom], { x: 10, y: 10 })).toBe(0)
    expect(redactionAtPoint([bottom], { x: 59.9, y: 59.9 })).toBe(0)
    expect(redactionAtPoint([bottom], { x: 60, y: 30 })).toBeNull()
    expect(redactionAtPoint([bottom], { x: 30, y: 60 })).toBeNull()
  })
})
