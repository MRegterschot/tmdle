import { createHash, randomBytes } from "node:crypto"
import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { DatabaseSync } from "node:sqlite"

import type {
  Board,
  Leaderboard,
  LeaderboardEntry,
  DailyRoll,
} from "@/lib/leaderboard"
import type { TmxMap } from "@/lib/tmx"

export interface Player {
  accountId: string
  name: string
}

export const SESSION_DAYS = 90
const TOP = 50

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS players (
    account_id TEXT PRIMARY KEY,
    name TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES players ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS dailies (
    date TEXT NOT NULL,
    account_id TEXT NOT NULL REFERENCES players ON DELETE CASCADE,
    score INTEGER NOT NULL,
    map TEXT NOT NULL,
    PRIMARY KEY (date, account_id)
  ) STRICT;
`

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex")

// SQLite store for accounts and ranked dailies. Pass ":memory:" in tests.
export function createStore(path: string) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;")
  db.exec(SCHEMA)

  const getDaily = (accountId: string, date: string): DailyRoll | null => {
    const row = db
      .prepare(
        "SELECT score, map FROM dailies WHERE account_id = ? AND date = ?"
      )
      .get(accountId, date)
    return row
      ? { date, total: Number(row.score), map: JSON.parse(String(row.map)) }
      : null
  }

  return {
    // Creates the player or updates their display name.
    savePlayer({ accountId, name }: Player) {
      db.prepare(
        `INSERT INTO players (account_id, name) VALUES (?, ?)
         ON CONFLICT (account_id) DO UPDATE SET name = excluded.name`
      ).run(accountId, name)
    },

    // Returns the cookie token; only its hash is stored.
    createSession(accountId: string, now = Date.now()) {
      db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now)
      const token = randomBytes(32).toString("base64url")
      db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(
        hashToken(token),
        accountId,
        now + SESSION_DAYS * 86_400_000
      )
      return token
    },

    getSessionPlayer(token: string, now = Date.now()): Player | null {
      const row = db
        .prepare(
          `SELECT p.account_id, p.name FROM sessions s
           JOIN players p USING (account_id)
           WHERE s.token_hash = ? AND s.expires_at > ?`
        )
        .get(hashToken(token), now)
      return row
        ? { accountId: String(row.account_id), name: String(row.name) }
        : null
    },

    deleteSession(token: string) {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(
        hashToken(token)
      )
    },

    getDaily,

    // The first roll of the day wins; later ones get that first result back.
    saveDaily(
      accountId: string,
      date: string,
      total: number,
      map: TmxMap
    ): DailyRoll {
      db.prepare("INSERT OR IGNORE INTO dailies VALUES (?, ?, ?, ?)").run(
        date,
        accountId,
        total,
        JSON.stringify(map)
      )
      return getDaily(accountId, date)!
    },

    getLeaderboard(
      board: Board,
      date: string,
      accountId: string | null
    ): Leaderboard {
      // SQLite takes the bare `map` column from the row that holds MAX(score)
      const rows = db
        .prepare(
          `WITH totals AS (
             SELECT account_id, SUM(score) AS total, COUNT(*) AS days,
                    MAX(score) AS best, map
             FROM dailies WHERE (?1 = 'all' OR date = ?2)
             GROUP BY account_id
           ), ranked AS (
             SELECT *, RANK() OVER (ORDER BY total DESC) AS rank,
                    ROW_NUMBER() OVER (ORDER BY total DESC, account_id) AS pos,
                    COUNT(*) OVER () AS players
             FROM totals
           )
           SELECT r.account_id, r.rank, r.pos, r.players, r.total, r.days, p.name,
                  r.map ->> '$.MapId' AS map_id,
                  COALESCE(NULLIF(r.map ->> '$.GbxMapName', ''), r.map ->> '$.Name') AS map_name
           FROM ranked r JOIN players p USING (account_id)
           WHERE r.pos <= ?3 OR r.account_id = ?4
           ORDER BY r.pos`
        )
        .all(board, date, TOP, accountId)
      const toEntry = (r: (typeof rows)[number]): LeaderboardEntry => ({
        rank: Number(r.rank),
        name: String(r.name),
        score: Number(r.total),
        days: Number(r.days),
        mapId: Number(r.map_id),
        mapName: String(r.map_name),
        isMe: r.account_id === accountId,
      })
      const me = rows.find((r) => r.account_id === accountId)
      return {
        entries: rows.filter((r) => Number(r.pos) <= TOP).map(toEntry),
        me: me ? toEntry(me) : null,
        players: Number(rows[0]?.players ?? 0),
      }
    },
  }
}

let store: ReturnType<typeof createStore> | undefined

// Opened on first use so `next build` never touches the database.
export const getStore = () =>
  (store ??= createStore(process.env.DATABASE_PATH ?? "data/tmdle.db"))
