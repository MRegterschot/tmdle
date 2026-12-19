import { ImageResponse } from "next/og"

import { CATEGORY_MAX, medalFor } from "@/lib/scoring"
import { CATEGORY_LABELS, categoryTier, type SharedResult } from "@/lib/share"
import { fetchThumbnail, parseMapId } from "@/lib/tmx"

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

// Brighter than the emoji for tier 0, so it stays visible on the dark background.
const tierColors = [
  "#71717a",
  "#ef4444",
  "#eab308",
  "#22c55e",
  "#3b82f6",
  "#a855f7",
]

const medalColors = {
  champion: "#f43f5e",
  author: "#22c55e",
  gold: "#facc15",
  silver: "#cbd5e1",
  bronze: "#d97706",
}

function Row(props: { label: string; points: number; color: string }) {
  const { label, points, color } = props
  const width = Math.min(100, (points / CATEGORY_MAX) * 100)
  return (
    <div style={{ display: "flex", alignItems: "center", height: 41 }}>
      <div style={{ width: 160, fontSize: 30, color: "#d4d4d8" }}>{label}</div>
      <div
        style={{
          flex: 1,
          display: "flex",
          height: 16,
          borderRadius: 8,
          backgroundColor: "rgba(255,255,255,0.1)",
        }}
      >
        <div
          style={{
            width: `${width}%`,
            borderRadius: 8,
            backgroundColor: color,
          }}
        />
      </div>
      <div
        style={{
          width: 104,
          display: "flex",
          justifyContent: "flex-end",
          fontSize: 30,
        }}
      >
        {points.toLocaleString("en")}
      </div>
    </div>
  )
}

// Total and medal, with the points per category and from badges below.
function Result({ result }: { result: SharedResult }) {
  const medal = medalFor(result.total)
  const color = medal ? medalColors[medal.id] : "#a1a1aa"
  return (
    <div
      style={{
        width: "100%",
        maxWidth: 800,
        padding: "0 40px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 22,
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <div style={{ fontSize: 100, lineHeight: 1, letterSpacing: -4 }}>
            {result.total.toLocaleString("en")}
          </div>
          <div style={{ marginLeft: 14, fontSize: 34, color: "#d4d4d8" }}>
            points
          </div>
        </div>
        <div
          style={{
            padding: "8px 24px",
            borderRadius: 999,
            border: `3px solid ${color}`,
            fontSize: 32,
            color,
          }}
        >
          {medal?.name ?? "No medal"}
        </div>
      </div>
      {result.categories.map((points, i) => (
        <Row
          key={CATEGORY_LABELS[i]}
          label={CATEGORY_LABELS[i]}
          points={points}
          color={tierColors[categoryTier(points)]}
        />
      ))}
      <Row label="Badges" points={result.badgeTotal} color="#f8fafc" />
    </div>
  )
}

interface OgOptions {
  // Data URL of the map thumbnail, shown on the left
  thumbnail?: string | null
  // Shown instead of the tagline and squares
  result?: SharedResult | null
}

// Link preview for a map, with the breakdown of a player's result when given.
export async function mapOgImage(mapId: string, result?: SharedResult | null) {
  const id = parseMapId(mapId)
  const thumbnail = id ? await fetchThumbnail(id) : null
  return ogImage(
    { thumbnail, result },
    // Short cache, so a TMX hiccup doesn't stick
    thumbnail
      ? undefined
      : { headers: { "Cache-Control": "public, max-age=60" } }
  )
}

// Branded link preview.
export function ogImage(
  { thumbnail, result }: OgOptions = {},
  init?: ResponseInit
) {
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
          // Narrower next to a result, to give the breakdown room
          width={result ? 480 : OG_SIZE.height}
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
        {result ? (
          <Result result={result} />
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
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
        )}
      </div>
    </div>,
    { ...OG_SIZE, ...init }
  )
}
