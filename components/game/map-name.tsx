import { parseTmFormat } from "@/lib/tm-format"

// Renders a map name with its in-game colors and styles.
export function MapName({
  gbxName,
  fallback,
}: {
  gbxName: string
  fallback: string
}) {
  const segments = parseTmFormat(gbxName || fallback)
  if (!segments.some((s) => s.text.trim())) return <>{fallback}</>
  return (
    <>
      {segments.map((s, i) => (
        <span
          key={i}
          style={{ color: s.color }}
          className={`${s.bold ? "font-black" : ""} ${s.italic ? "italic" : ""} [text-shadow:0_1px_2px_rgb(0_0_0/0.35)]`}
        >
          {s.text}
        </span>
      ))}
    </>
  )
}
