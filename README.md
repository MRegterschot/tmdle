# TMdle

An RNG “dle” game inspired by rngdle, wikirng, and seedle: roll random Trackmania Exchange maps and score points.

## How to play

You get one roll per day, and everyone gets their own random map. The daily resets at midnight Central European Time (CET/CEST). It earns points from nine categories and any badges it qualifies for. Your medal is based on the total:

| Medal       | Points | Roughly |
| ----------- | -----: | ------: |
| 👑 Champion |  7,900 |  top 1% |
| 🟢 Author   |  5,000 | top 10% |
| 🥇 Gold     |  4,200 | top 20% |
| 🥈 Silver   |  3,250 | top 40% |
| 🥉 Bronze   |  2,300 | top 75% |

Thresholds were tuned on about 5,200 random TMX maps.

## TMdle Line

At `/line`, everyone gets the same puzzle each day: a 3D line showing where the world record run drove on an official campaign map. You have six guesses. A wrong guess tells you whether the map is from the right season, and unlocks the next hint: the world record time and its driver, the surfaces the car drove on, the season, the year with a blurred thumbnail, and finally the clear thumbnail with the blocks under the line.

Freeplay at `/line/free` has the same rules, as often as you like, in two categories: all official seasonal campaigns, and EMC seasons 1 to 8. For EMC maps the year unlocks before the season. Maps don't repeat until you've had them all, and today's daily map is left out. A line is fetched from Nadeo the first time its map comes up and stored for reuse.

Signed-in players have their daily guesses saved to their account, so a game can't be restarted and continues on another device. Their finished games count for the Line leaderboard: 6 points for a win on the first guess down to 1 on the sixth, and 0 for a loss. Guests keep their game in the browser and don't count; signing in takes today's guest game along. Nothing stops a player from looking up the answer as a guest in another browser first.

The first visitor of the day triggers the daily's build: the server picks a random map that hasn't been used, downloads its world record replay and stores the line in SQLite. Requests to Nadeo are limited to two per second.

The blocks come from the map file. Only blocks whose surface the car touched are kept, drawn as simplified shapes from `lib/blocks.ts`. Where the car drove on something without a known shape, such as loops and custom blocks, a strip of road follows the car instead.

## Scoring

Each formula below is capped at 100, then multiplied by 10, so a category is worth up to 1,000 points.

| Category   | Formula                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| Vintage    | 18 points per year since upload.                                                                        |
| Duration   | `abs(ln(max(author time, 1 ms) / 40,000 ms)) × 34`.                                                     |
| Fame       | `log₂(awards + 1) × 14`.                                                                                |
| Traffic    | `log₁₀(downloads + online records + 1) × 25`.                                                           |
| Difficulty | TMX difficulty index × 20.                                                                              |
| Tag rarity | Sum of tag weights (default 15); niche tags weigh more.                                                 |
| Vibes      | Night mood 35 (other non-day mood 25), non-stadium car 40, non-race mode 40, and multilap 20.           |
| Craft      | Custom items × 0.5 (max 50) + map-name formatting codes × 3 (max 25) + images and videos × 10 (max 25). |
| Speedrun   | `max(0, (author time − world record) / author time × 400)`; zero without both times.                    |

### Badges

Badges add flat bonus points. Besides map stats they reward pure coincidence: the map ID, the author time, the name and the upload date (UTC). Combos are judged last, on everything the map already earned.

#### Classics

| Badge              | Rarity    | Condition                                          | Points |
| ------------------ | --------- | -------------------------------------------------- | -----: |
| 🚀 Day One         | Legendary | Uploaded in July 2020, the month TM2020 launched   |  1,500 |
| 🏆 Hall of Fame    | Legendary | 100 or more awards                                 |  1,500 |
| 🎯 Milestone       | Legendary | Map ID is a multiple of 10,000                     |  2,000 |
| 🏃 Marathon        | Epic      | Author time of 5 minutes or more                   |  1,000 |
| 🛡️ Untouchable     | Epic      | 10+ online records and nobody beat the author time |  1,000 |
| 💥 Demolished      | Epic      | WR is at least 25% faster than the author time     |    800 |
| 🤪 Lunatic         | Epic      | Rated Lunatic or Impossible                        |    800 |
| 🗺️ Side Quest      | Epic      | Tagged RPG                                         |    800 |
| 👾 1337            | Epic      | Map ID contains 1337                               |  1,337 |
| ⚡ Blink           | Rare      | Author time under 10 seconds                       |    500 |
| 💖 Crowd Favourite | Rare      | 20 or more awards                                  |    500 |
| 📸 Photo Finish    | Rare      | WR within 10ms of the author time                  |    600 |
| 🏠 Home Turf       | Rare      | The author holds the world record                  |    500 |
| 🚙 Wrong Car       | Rare      | Not driven with the stadium car                    |    600 |
| 🎪 Not a Race      | Rare      | Stunt, Platform, Royal or another non-race mode    |    600 |
| 📦 Item Hoarder    | Rare      | 100 or more custom items                           |    500 |
| 😵 Pain Enjoyer    | Rare      | Tagged Kacky                                       |    500 |
| 🪞 Palindrome      | Rare      | Map ID reads the same backwards                    |    777 |
| 🎨 Fresh Paint     | Uncommon  | Uploaded in the last 30 days                       |    250 |
| 👻 Ghost Town      | Uncommon  | No awards and no online records                    |    300 |
| 🦉 Night Owl       | Uncommon  | Night mood                                         |    200 |
| 🔁 Round and Round | Uncommon  | Multilap map                                       |    250 |
| 🌈 Rainbow Road    | Uncommon  | Map name uses 6+ formatting codes                  |    250 |
| 🍲 Tag Soup        | Uncommon  | 4 or more tags                                     |    300 |
| 🤡 Certified LOL   | Uncommon  | Tagged LOL                                         |    300 |
| 😏 Nice            | Uncommon  | Map ID contains 69 or 420                          |    420 |

#### Lucky numbers

| Badge               | Rarity    | Condition                                            | Points |
| ------------------- | --------- | ---------------------------------------------------- | -----: |
| 🎰 Jackpot          | Legendary | Map ID contains 777                                  |  1,777 |
| 📐 Fair and Square  | Legendary | Map ID is a perfect square                           |  1,600 |
| 🙃 Upside Down      | Legendary | Map ID reads the same when you flip your monitor     |  2,500 |
| 🍀 Four of a Kind   | Epic      | Map ID has the same digit 4 or more times            |  1,000 |
| 🪜 Straight         | Epic      | Map ID contains 4 digits in a row, like 1234 or 8765 |  1,000 |
| 🕶️ Licence to Drift | Epic      | Map ID contains 007                                  |  1,007 |
| 🚧 Map Not Found    | Epic      | Map ID contains 404                                  |  1,040 |
| 🃏 Full House       | Rare      | Map ID has 3 of one digit and at least 2 of another  |    500 |
| 🎱 Oddball          | Rare      | Every digit of the map ID is odd                     |    500 |
| ⚖️ Even Steven      | Rare      | Every digit of the map ID is even                    |    500 |
| 🎲 Three of a Kind  | Uncommon  | Map ID has the same digit exactly 3 times            |    250 |
| ♠️ Blackjack        | Uncommon  | Map ID digits add up to 21                           |    210 |
| 🤖 Optimus Prime    | Uncommon  | Map ID is a prime number                             |    230 |

#### Clockwork

| Badge                   | Rarity    | Condition                                                     | Points |
| ----------------------- | --------- | ------------------------------------------------------------- | -----: |
| 👯 Déjà Vu              | Legendary | World record and author time differ but share all 3 decimals  |  1,500 |
| ⏱️ On the Dot           | Epic      | Author time ends in exactly .000                              |  1,000 |
| 🕒 Triple Tick          | Epic      | Author time ends in 3 identical decimals, like .777           |    900 |
| ♾️ Time Loop            | Epic      | Author time reads the same backwards, like 24.542             |    900 |
| 🥧 Slice of Pi          | Epic      | Author time starts with 3, 1, 4                               |  1,314 |
| 🌌 The Answer           | Rare      | Author time of 42 seconds. Don't panic                        |    420 |
| 🎖️ Minute Man           | Rare      | Author time within half a second of 1 minute                  |    600 |
| ✨ Written in the Stars | Uncommon  | Map ID contains the author time in whole seconds (10 or more) |    300 |

#### Wordplay

| Badge                 | Rarity    | Condition                                                   | Points |
| --------------------- | --------- | ----------------------------------------------------------- | -----: |
| 🤥 Liar, Liar         | Legendary | Called easy, chill or simple, but rated Expert or harder    |  2,000 |
| 🔇 Vwls r fr Lsrs     | Epic      | Map name has 3+ letters and not a single vowel              |    800 |
| 🏎️ Racecar            | Epic      | A word of 4+ letters in the name reads the same backwards   |  1,000 |
| 🍕 Snack Break        | Epic      | Map name contains something edible                          |    800 |
| 🐾 Bring Your Pet     | Epic      | Map name contains an animal                                 |    800 |
| 🤏 Minimalist         | Rare      | Map name of 4 characters or fewer                           |    500 |
| 📜 Novelist           | Rare      | Map name of 40 or more characters                           |    500 |
| 👅 Tongue Twister     | Rare      | 2+ words in the map name, all starting with the same letter |    500 |
| 🔤 Alphabet Soup      | Rare      | Map name uses 15 or more different letters of the alphabet  |    600 |
| 🎬 The Sequel         | Rare      | Map name ends in 2 or II. The first one was better          |    400 |
| ❓ Existential Crisis | Rare      | Map name contains a question mark                           |    400 |
| 🧪 Ship It            | Rare      | Uploaded with test, WIP, beta or untitled in the name       |    500 |
| 🤳 Ego Trip           | Rare      | The author put their own name in the map name               |    500 |
| 📢 CAPS LOCK          | Uncommon  | Map name is all capitals (5+ letters)                       |    250 |

#### Calendar

| Badge              | Rarity    | Condition                                     | Points |
| ------------------ | --------- | --------------------------------------------- | -----: |
| 🎂 Happy Birthday  | Legendary | Uploaded on this exact day in an earlier year |  1,500 |
| 🎃 Trick or Track  | Legendary | Uploaded on Halloween                         |  1,500 |
| 🍾 Hangover Build  | Legendary | Uploaded on New Year's Day                    |  1,500 |
| 🎭 April Fool      | Legendary | Uploaded on 1 April                           |  1,500 |
| 🐸 Leap of Faith   | Legendary | Uploaded on 29 February                       |  2,900 |
| 🌠 Make a Wish     | Legendary | Uploaded at 11:11 or 22:22 UTC                |  2,000 |
| 🔪 Friday the 13th | Epic      | Uploaded on a Friday the 13th                 |  1,313 |
| 🎄 Under the Tree  | Epic      | Uploaded on 24, 25 or 26 December             |  1,225 |
| 🥱 Insomniac       | Uncommon  | Uploaded between 03:00 and 05:00 UTC          |    300 |

#### Community

| Badge                 | Rarity    | Condition                                       | Points |
| --------------------- | --------- | ----------------------------------------------- | -----: |
| 🧘 Perfectly Balanced | Legendary | Exactly as many downloads as online records     |  1,500 |
| 🤝 Teamwork           | Epic      | Built by 2 or more authors                      |    800 |
| 💬 Talk of the Town   | Epic      | 5 or more comments                              |    900 |
| 🍿 Drama              | Epic      | 2+ comments, and more comments than awards      |  1,000 |
| 💎 Hidden Gem         | Epic      | 3 or more awards with under 150 downloads       |  1,000 |
| 🧐 Perfectionist      | Epic      | Still being updated a year or more after upload |    900 |
| 🔥 GPU Killer         | Rare      | Display cost of 15,000 or more                  |    600 |

#### Combos

| Badge             | Rarity   | Condition                                      | Points |
| ----------------- | -------- | ---------------------------------------------- | -----: |
| 🧨 Combo          | Epic     | Earn 6 or more other badges on one map         |  1,000 |
| 🧩 All-Rounder    | Epic     | Score 200 or more in at least 7 categories     |  1,000 |
| 📈 Maxed Out      | Uncommon | Score the full 1,000 in any category           |    250 |
| 📉 Flatline       | Uncommon | Score 0 in 4 or more categories                |    250 |
| 🍔 Nothing Burger | Uncommon | Earn no other badge at all. Have a pity burger |    300 |

## Tech

- Next.js 16 App Router.
- Tailwind v4 with shadcn theme tokens; shadcn CLI v4.
- Vercel UI SDK (`@ui-sdk/react`) behaviors wrapped in `components/ui`.
- Trackmania Exchange API called from the server only.
- `localStorage` stores stats and badge collection.
- Trackmania (Nadeo) OAuth for accounts. `/api/roll` gives each account one roll per day, stored on the server. Guests get one per browser per day, tracked with a cookie, and don't count for the leaderboard.
- SQLite (`node:sqlite`) stores players, sessions, ranked dailies and Line games in `data/tmdle.db`, a Docker volume in production.

## Configuration

Set these in `.env.local`, or as environment variables in production:

| Variable                   | Purpose                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `TRACKMANIA_CLIENT_ID`     | OAuth client ID from [api.trackmania.com](https://api.trackmania.com)                                        |
| `TRACKMANIA_CLIENT_SECRET` | OAuth client secret                                                                                          |
| `NADEO_SERVICE_LOGIN`      | Login of a Trackmania [service account](https://webservices.openplanet.dev/auth/service), used by TMdle Line |
| `NADEO_SERVICE_PASSWORD`   | Password of that service account. Escape `$` as `\$` in `.env.local`.                                        |
| `NEXT_PUBLIC_SITE_URL`     | Public URL, defaults to production. Read at build time.                                                      |
| `DATABASE_PATH`            | SQLite file, defaults to `data/tmdle.db`                                                                     |

The OAuth redirect URL is `<site URL>/api/auth/callback/nadeo` and must be registered with Nadeo. To sign in locally, register a `http://localhost:3000` one too and set `NEXT_PUBLIC_SITE_URL` to match.

## Staging

The `staging` branch deploys to [tmdle-staging.dikkeboktor.nl](https://tmdle-staging.dikkeboktor.nl) with its own database. It sets `NEXT_PUBLIC_SITE_URL`, and `NPM_ALIAS` so the proxy can tell it apart from the live app.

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
