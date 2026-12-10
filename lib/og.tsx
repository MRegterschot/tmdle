import { ImageResponse } from "next/og"

export const OG_SIZE = { width: 1200, height: 630 }

const squareColors = [
  "#3f3f46",
  "#ef4444",
  "#eab308",
  "#22c55e",
  "#3b82f6",
  "#a855f7",
  "#3f3f46",
  "#22c55e",
  "#3b82f6",
]

// Branded link preview, with the map thumbnail (a data URL) beside the logo when given.
export function ogImage(thumbnail?: string, init?: ResponseInit) {
  const scale = thumbnail ? 0.8 : 1
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#0a0a0a",
        backgroundImage:
          "linear-gradient(125deg, transparent 0%, rgba(34, 197, 94, 0.12) 48%, rgba(59, 130, 246, 0.12) 52%, transparent 100%), repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 38px)",
        color: "white",
      }}
    >
      {thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbnail}
          alt=""
          width={OG_SIZE.height}
          height={OG_SIZE.height}
          style={{ objectFit: "cover" }}
        />
      ) : (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 18,
            height: 96,
            background: "linear-gradient(#22c55e, #3b82f6)",
            borderBottomRightRadius: 12,
          }}
        />
      )}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            fontSize: 160 * scale,
            lineHeight: 1,
            fontWeight: 900,
            letterSpacing: -8 * scale,
          }}
        >
          TMdle
        </div>
        <div
          style={{
            marginTop: 24,
            fontSize: 32 * scale,
            color: "#d4d4d8",
            letterSpacing: 0.2,
          }}
        >
          Roll random Trackmania maps for points
        </div>
        <div style={{ display: "flex", gap: 12 * scale, marginTop: 44 }}>
          {squareColors.map((color, index) => (
            <div
              key={index}
              style={{
                width: 48 * scale,
                height: 48 * scale,
                borderRadius: 10 * scale,
                backgroundColor: color,
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            />
          ))}
        </div>
      </div>
    </div>,
    { ...OG_SIZE, ...init }
  )
}
