import { ImageResponse } from "next/og"

export const alt = "TMdle: roll random Trackmania maps for points"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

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

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          overflow: "hidden",
          backgroundColor: "#0a0a0a",
          backgroundImage:
            "linear-gradient(125deg, transparent 0%, rgba(34, 197, 94, 0.12) 48%, rgba(59, 130, 246, 0.12) 52%, transparent 100%), repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 38px)",
          color: "white",
        }}
      >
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
        <div
          style={{
            fontSize: 160,
            lineHeight: 1,
            fontWeight: 900,
            letterSpacing: -8,
          }}
        >
          TMdle
        </div>
        <div
          style={{
            marginTop: 24,
            fontSize: 32,
            color: "#d4d4d8",
            letterSpacing: 0.2,
          }}
        >
          Roll random Trackmania maps for points
        </div>
        <div style={{ display: "flex", gap: 12, marginTop: 44 }}>
          {squareColors.map((color, index) => (
            <div
              key={index}
              style={{
                width: 48,
                height: 48,
                borderRadius: 10,
                backgroundColor: color,
                border: "1px solid rgba(255,255,255,0.12)",
              }}
            />
          ))}
        </div>
      </div>
    ),
    size
  )
}
