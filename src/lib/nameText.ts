import type { NameStyle } from '../types/design'

const CURVE_RADIUS_PER_TEXT_WIDTH = .5
const MIN_CURVE_RADIUS = 500

/** Centers, fits, and draws a jersey name without allowing it to exceed its safe width. */
export function drawNameText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  baselineY: number,
  style: NameStyle,
  maxWidth: number,
) {
  const textWidth = ctx.measureText(text).width
  if (!textWidth) return

  const scale = Math.min(1, maxWidth / textWidth)
  ctx.save()
  ctx.translate(centerX, baselineY)
  ctx.scale(scale, scale)

  if (style === 'straight') {
    ctx.fillText(text, 0, 0)
    ctx.restore()
    return
  }

  const characters = Array.from(text)
  const radius = Math.max(MIN_CURVE_RADIUS, textWidth * CURVE_RADIUS_PER_TEXT_WIDTH)
  let previousWidth = 0

  for (const [index, character] of characters.entries()) {
    const nextWidth = ctx.measureText(characters.slice(0, index + 1).join('')).width
    const offset = (previousWidth + nextWidth) / 2 - textWidth / 2
    const angle = offset / radius
    const x = radius * Math.sin(angle)
    const y = radius * (1 - Math.cos(angle))

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.fillText(character, 0, 0)
    ctx.restore()

    previousWidth = nextWidth
  }
  ctx.restore()
}
