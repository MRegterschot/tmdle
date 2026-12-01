export interface TextSegment {
  text: string
  color?: string
  bold?: boolean
  italic?: boolean
}

// Parses Trackmania $-formatting into styled segments (colors, $o bold, $i italic, $z/$g reset).
export function parseTmFormat(raw: string): TextSegment[] {
  // Some TMX names start with a byte order mark
  const input = raw.replace(/\uFEFF/g, "")
  const segments: TextSegment[] = []
  let style: Omit<TextSegment, "text"> = {}
  let buffer = ""
  const flush = () => {
    if (buffer) segments.push({ text: buffer, ...style })
    buffer = ""
  }

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (ch !== "$") {
      buffer += ch
      continue
    }
    const next = input[i + 1]
    if (next === undefined) break
    if (next === "$") {
      buffer += "$"
      i++
      continue
    }
    const hex = input.slice(i + 1, i + 4)
    if (/^[0-9a-f]{3}$/i.test(hex)) {
      flush()
      style = { ...style, color: `#${hex}` }
      i += 3
      continue
    }
    flush()
    const code = next.toLowerCase()
    if (code === "o" || code === "b") style = { ...style, bold: true }
    else if (code === "i") style = { ...style, italic: true }
    else if (code === "z") style = {}
    else if (code === "g") style = { ...style, color: undefined }
    // $l[link] style links: skip the bracketed url
    if ((code === "l" || code === "h") && input[i + 2] === "[") {
      const end = input.indexOf("]", i + 2)
      if (end !== -1) i = end - 1
    }
    i++
  }
  flush()
  return segments
}

export const stripTmFormat = (input: string) =>
  parseTmFormat(input)
    .map((s) => s.text)
    .join("")
