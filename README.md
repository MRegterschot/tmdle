# TMdle

An RNG “dle” game inspired by rngdle, wikirng, and seedle: roll random Trackmania Exchange maps and score points.

## How to play

Roll 5 maps; each earns points from nine categories and any badges it qualifies for. You have 1 restart per run. Your run medal is based on the total:

| Medal | Minimum points |
| --- | ---: |
| Author | 1,800 |
| Gold | 1,500 |
| Silver | 1,250 |
| Bronze | 1,000 |

## Scoring

Each category is rounded and capped at 100 points.

| Category | Formula |
| --- | --- |
| Vintage | 18 points per year since upload. |
| Duration | `abs(ln(max(author time, 1 ms) / 40,000 ms)) × 34`. |
| Fame | `log₂(awards + 1) × 14`. |
| Traffic | `log₁₀(downloads + online records + 1) × 25`. |
| Difficulty | TMX difficulty index × 20. |
| Tag rarity | Sum of tag weights (default 15); niche tags weigh more. |
| Vibes | Night mood 35 (other non-day mood 25), non-stadium car 40, non-race mode 40, and multilap 20. |
| Craft | Custom items × 0.5 (max 50) + map-name formatting codes × 3 (max 25) + images and videos × 10 (max 25). |
| Speedrun | `max(0, (author time − world record) / author time × 400)`; zero without both times. |

### Badges

| Rarity | Name | Emoji | Condition | Points |
| --- | --- | :---: | --- | ---: |
| Common | — | — | No common badges are defined. | — |
| Uncommon | Fresh Paint | 🎨 | Uploaded in the last 30 days | 25 |
| Uncommon | Ghost Town | 👻 | No awards and no online records | 30 |
| Uncommon | Night Owl | 🦉 | Night mood | 20 |
| Uncommon | Round and Round | 🔁 | Multilap map | 25 |
| Uncommon | Rainbow Road | 🌈 | Map name uses 6+ formatting codes | 25 |
| Uncommon | Tag Soup | 🍲 | 4 or more tags | 30 |
| Uncommon | Certified LOL | 🤡 | Tagged LOL | 30 |
| Uncommon | Nice | 😏 | Map ID contains 69 or 420 | 42 |
| Rare | Blink | ⚡ | Author time under 10 seconds | 50 |
| Rare | Crowd Favourite | 💖 | 20 or more awards (but fewer than 100) | 50 |
| Rare | Photo Finish | 📸 | World record within 10 ms of author time | 60 |
| Rare | Home Turf | 🏠 | Author holds the world record | 50 |
| Rare | Wrong Car | 🚙 | Not driven with the stadium car | 60 |
| Rare | Not a Race | 🎪 | Non-race mode | 60 |
| Rare | Item Hoarder | 📦 | 100 or more custom items | 50 |
| Rare | Pain Enjoyer | 😵 | Tagged Kacky | 50 |
| Rare | Palindrome | 🪞 | Map ID reads the same backwards | 77 |
| Epic | Marathon | 🏃 | Author time of 5 minutes or more | 100 |
| Epic | Untouchable | 🛡️ | 10+ online records and author time unbeaten | 100 |
| Epic | Demolished | 💥 | World record at least 25% faster than author time | 80 |
| Epic | Lunatic | 🤪 | Rated Lunatic or Impossible | 80 |
| Epic | Side Quest | 🗺️ | Tagged RPG or RPG-Immersive | 80 |
| Epic | 1337 | 👾 | Map ID contains 1337 | 133 |
| Legendary | Day One | 🚀 | Uploaded in July 2020, the month TM2020 launched | 150 |
| Legendary | Hall of Fame | 🏆 | 100 or more awards | 150 |
| Legendary | Milestone | 🎯 | Map ID is a multiple of 10,000 | 200 |

## Tech

- Next.js 16 App Router.
- Tailwind v4 with shadcn theme tokens; shadcn CLI v4.
- Vercel UI SDK (`@ui-sdk/react`) behaviors wrapped in `components/ui`.
- Trackmania Exchange API proxied through `/api/roll`, which sets a User-Agent.
- `localStorage` stores stats and badge collection.

## Develop

```sh
npm install
npm run dev
npm test
npm run lint
npm run typecheck
npm run build
```

## Credits

Map data from [Trackmania Exchange](https://trackmania.exchange). TMdle is not affiliated with Nadeo or Ubisoft.
