import { expect, it } from "vitest"

import { EMC_MAPS } from "@/lib/server/emc-maps"

it("lists every EMC map once, with season 7 made of reused maps", () => {
  const campaigns = [...EMC_MAPS.values()]
  expect(campaigns).toHaveLength(64)
  expect(campaigns.filter((c) => c.endsWith(" + S7"))).toHaveLength(14)
  expect(campaigns.filter((c) => c === "EMC S8 2026")).toHaveLength(10)
  expect(campaigns.some((c) => c.startsWith("EMC S7"))).toBe(false)
})
