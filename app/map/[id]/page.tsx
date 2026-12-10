import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { Game } from "@/components/game/game"
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site"
import { stripTmFormat } from "@/lib/tm-format"
import { fetchMapsByIds, parseMapId } from "@/lib/tmx"

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = parseMapId((await params).id)
  if (!id) return {}
  // Without a map name the site defaults still make a usable embed
  const [map] = await fetchMapsByIds([id]).catch(() => [])
  if (!map) return {}
  const title = `${stripTmFormat(map.GbxMapName || map.Name)} · ${SITE_NAME}`
  return {
    title,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description: SITE_DESCRIPTION,
      url: `/map/${id}`,
    },
  }
}

// Landing page for shared results: the normal game, with the shared map in the link preview.
export default async function Page({ params }: Props) {
  if (!parseMapId((await params).id)) notFound()
  return (
    <main className="min-h-svh">
      <Game />
    </main>
  )
}
