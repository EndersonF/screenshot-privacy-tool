import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function openImage(page: Page, width = 800, height = 600, name = 'comprovante.png') {
  await page.goto('/')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const png = await page.evaluate(({ width, height }) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')!
    context.fillStyle = '#ee4444'
    context.fillRect(0, 0, width, height)
    return canvas.toDataURL('image/png').split(',')[1]
  }, { width, height })
  await page.locator('input[type=file]').setInputFiles({
    name,
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await expect(page.locator('canvas')).toHaveAttribute('width', String(width))
  await page.locator('canvas').evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished))
  })
}

async function dragRegion(page: Page, x1: number, y1: number, x2: number, y2: number) {
  const bounds = (await page.locator('canvas').boundingBox())!
  await page.mouse.move(bounds.x + bounds.width * x1, bounds.y + bounds.height * y1)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * x2, bounds.y + bounds.height * y2, { steps: 4 })
  await page.mouse.up()
}

async function pixel(page: Page, x: number, y: number) {
  return page.locator('canvas').evaluate((canvas: HTMLCanvasElement, point) =>
    [...canvas.getContext('2d')!.getImageData(point.x, point.y, 1, 1).data], { x, y })
}

test('atalhos Enter, Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z e Delete funcionam no editor', async ({ page }) => {
  await openImage(page, 200, 150)

  // Arrasta e confirma com Enter (sem focar botão)
  await dragRegion(page, 0.1, 0.1, 0.4, 0.4)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Região ocultada.')
  expect(await pixel(page, 50, 35)).toEqual([0, 0, 0, 255])

  // Desfaz com Ctrl+Z
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('status')).toHaveText('Última edição desfeita.')
  expect((await pixel(page, 50, 35))[0]).toBeGreaterThan(200)

  // Refaz com Ctrl+Y
  await page.keyboard.press('Control+y')
  await expect(page.getByRole('status')).toHaveText('Edição refeita.')
  expect(await pixel(page, 50, 35)).toEqual([0, 0, 0, 255])

  // Desfaz novamente e refaz com Ctrl+Shift+Z
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+Shift+Z')
  await expect(page.getByRole('status')).toHaveText('Edição refeita.')
  expect(await pixel(page, 50, 35)).toEqual([0, 0, 0, 255])

  // Clica na tarja e remove com Delete
  const bounds = (await page.locator('canvas').boundingBox())!
  await page.mouse.click(bounds.x + bounds.width * 0.25, bounds.y + bounds.height * 0.25)
  await expect(page.getByRole('button', { name: 'Remover ocultação', exact: true })).toBeVisible()
  await page.keyboard.press('Delete')
  await expect(page.getByRole('status')).toHaveText('Ocultação removida. Você pode desfazer esta ação.')
  expect((await pixel(page, 50, 35))[0]).toBeGreaterThan(200)
})

test('popover contextual aparece após soltar, confirma, descarta e remove sem invadir a topbar', async ({ page }) => {
  await openImage(page, 400, 300)
  const bounds = (await page.locator('canvas').boundingBox())!

  // Durante o arraste, o popover não aparece
  await page.mouse.move(bounds.x + bounds.width * 0.2, bounds.y + bounds.height * 0.2)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5, { steps: 4 })
  await expect(page.locator('.selection-popover')).toHaveCount(0)
  await page.mouse.up()

  // Após soltar, aparece dentro do stage e abaixo da topbar
  const popover = page.locator('.selection-popover')
  await expect(popover).toBeVisible()
  const topbarBounds = (await page.locator('.topbar').boundingBox())!
  const popBounds = (await popover.boundingBox())!
  expect(popBounds.y).toBeGreaterThanOrEqual(topbarBounds.y + topbarBounds.height)

  // Descartar pelo botão do popover
  await page.getByRole('button', { name: 'Descartar seleção' }).click()
  await expect(popover).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('Seleção cancelada.')

  // Confirmar pelo botão contextual Ocultar
  await dragRegion(page, 0.2, 0.2, 0.5, 0.5)
  await page.getByRole('button', { name: 'Ocultar seleção atual' }).click()
  await expect(popover).toHaveCount(0)
  expect(await pixel(page, 140, 100)).toEqual([0, 0, 0, 255])

  // Selecionar tarja e remover pelo botão contextual Remover
  await page.mouse.click(bounds.x + bounds.width * 0.35, bounds.y + bounds.height * 0.35)
  await expect(page.getByRole('button', { name: 'Remover esta ocultação' })).toBeVisible()
  await page.getByRole('button', { name: 'Remover esta ocultação' }).click()
  await expect(popover).toHaveCount(0)
  expect((await pixel(page, 140, 100))[0]).toBeGreaterThan(200)
})

test('Ctrl+wheel amplia e reduz e segurar Espaço ativa pan temporário sem travar o botão Mover', async ({ page }) => {
  await openImage(page, 1600, 1200)
  const canvas = page.locator('canvas')
  const viewport = page.locator('.image-viewport')
  const initialWidth = (await canvas.boundingBox())!.width

  // Zoom in via Ctrl+wheel sobre o centro do viewport
  const vpBox = (await viewport.boundingBox())!
  await page.mouse.move(vpBox.x + vpBox.width / 2, vpBox.y + vpBox.height / 2)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -120)
  await page.mouse.wheel(0, -120)
  await page.keyboard.up('Control')

  await expect.poll(async () => (await canvas.boundingBox())!.width).toBeGreaterThan(initialWidth * 1.4)

  // Segurar Espaço ativa classe de mover sem mudar aria-pressed do botão Mover imagem
  const moveButton = page.getByRole('button', { name: 'Mover imagem', exact: true })
  await expect(moveButton).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.down('Space')
  await expect(viewport).toHaveClass(/image-viewport--moving/)
  await expect(moveButton).toHaveAttribute('aria-pressed', 'false')

  const beforeScroll = await viewport.evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop }))
  await page.mouse.move(vpBox.x + vpBox.width / 2, vpBox.y + vpBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(vpBox.x + vpBox.width / 2 - 80, vpBox.y + vpBox.height / 2 - 60, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.up('Space')

  await expect(viewport).not.toHaveClass(/image-viewport--moving/)
  const afterScroll = await viewport.evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop }))
  expect(afterScroll.left).toBeGreaterThan(beforeScroll.left + 30)
  expect(afterScroll.top).toBeGreaterThan(beforeScroll.top + 20)
})

test('cancelar substituição restaura o status anterior em vez de prender Abrindo imagem…', async ({ page }) => {
  await openImage(page, 200, 150)
  await dragRegion(page, 0.1, 0.1, 0.4, 0.4)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toHaveText('Região ocultada.')

  // Tenta substituir por outra imagem e cancela
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 80
    canvas.height = 60
    canvas.getContext('2d')!.fillRect(0, 0, 80, 60)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.locator('input[type=file]').setInputFiles({
    name: 'outra.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Região ocultada.')
})

test('download usa nome baseado no arquivo original ou timestamp para prints colados', async ({ page }) => {
  await openImage(page, 160, 120, 'fatura-abril.png')
  await dragRegion(page, 0.2, 0.2, 0.5, 0.5)
  await page.keyboard.press('Enter')

  const firstDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PNG', exact: true }).click()
  expect((await firstDownload).suggestedFilename()).toBe('fatura-abril-protegido.png')

  // Colagem genérica (image.png) gera tampei-AAAAMMDD-HHMM.png
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 100
    canvas.height = 80
    canvas.getContext('2d')!.fillRect(0, 0, 100, 80)
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
    const transfer = new DataTransfer()
    transfer.items.add(new File([blob], 'image.png', { type: 'image/png' }))
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true }))
  })
  await page.getByRole('button', { name: 'Descartar e substituir' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('width', '100')
  await dragRegion(page, 0.2, 0.2, 0.6, 0.6)
  await page.keyboard.press('Enter')

  const pastedDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PNG', exact: true }).click()
  expect((await pastedDownload).suggestedFilename()).toMatch(/^tampei-\d{8}-\d{4}\.png$/)
})
