import { expect, it } from "vitest"

import { ESPORTS_CAMPAIGNS } from "@/lib/server/esports-maps"

it("lists every esports map only once across campaigns", () => {
  const uids = ESPORTS_CAMPAIGNS.flatMap(([, maps]) => maps)
  expect(new Set(uids).size).toBe(uids.length)
})

it.each([
  ["TMGL", 49],
  ["TMWT", 40],
  ["TMWC", 36],
  ["Red Bull Faster", 16],
  ["XPEVO", 20],
] as const)("lists all %s maps", (category, count) => {
  const uids = ESPORTS_CAMPAIGNS.filter(([campaign]) =>
    campaign.startsWith(`${category} `)
  ).flatMap(([, maps]) => maps)
  expect(uids).toHaveLength(count)
})

it("names every campaign with its esports category and year", () => {
  for (const [campaign] of ESPORTS_CAMPAIGNS) {
    expect(campaign).toMatch(/^(TMGL|TMWT|TMWC|Red Bull Faster|XPEVO) /)
    expect(campaign).toMatch(/\b\d{4}\b/)
  }
})
