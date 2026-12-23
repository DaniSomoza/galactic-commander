// Approximate width of a character of the UI font, relative to the font size.
const CHARACTER_WIDTH = 0.58

// Font size (px) that keeps a text on a single line in the given width.
function fitFontSize(text: string, width: number, maxFontSize = 12, minFontSize = 7): number {
  const fontSize = width / (Math.max(text.length, 1) * CHARACTER_WIDTH)
  return Math.max(minFontSize, Math.min(maxFontSize, Math.floor(fontSize * 10) / 10))
}

export default fitFontSize
