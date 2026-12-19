import { createHash, randomBytes, randomUUID } from "node:crypto"
import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { DatabaseSync } from "node:sqlite"

import type {
  Board,
  Leaderboard,
  LeaderboardEntry,
  DailyRoll,
} from "@/lib/leaderboard"
import {
  MAX_GUESSES,
  type LineLeaderboard,
  type LineLeaderboardEntry,
  type LinePoint,
  type LineProgress,
  type LineRef,
  type MapOption,
} from "@/lib/line"
import { scoreDaily } from "@/lib/scoring"
import { sharePath } from "@/lib/share"
import type { TmxMap } from "@/lib/tmx"

export interface Player {
  accountId: string
  name: string
}

export interface StoredLine {
  answer: MapOption & { record: number }
  points: LinePoint[]
}

export interface Thumbnails {
  clear: Uint8Array<ArrayBuffer>
  blurred: Uint8Array<ArrayBuffer>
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
  CREATE INDEX IF NOT EXISTS dailies_map ON dailies (map ->> '$.MapId');
  CREATE TABLE IF NOT EXISTS lines (
    date TEXT PRIMARY KEY,
    map_uid TEXT NOT NULL,
    data TEXT NOT NULL,
    clear BLOB NOT NULL,
    blurred BLOB NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS map_lines (
    map_uid TEXT PRIMARY KEY,
    id TEXT NOT NULL UNIQUE,
    data TEXT NOT NULL,
    clear BLOB NOT NULL,
    blurred BLOB NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS line_games (
    date TEXT NOT NULL,
    account_id TEXT NOT NULL REFERENCES players ON DELETE CASCADE,
    guesses TEXT NOT NULL,
    status TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (date, account_id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS line_options (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    maps TEXT NOT NULL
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

    // Every ranked roll of one map, newest first.
    getMapRolls: (mapId: number) =>
      db
        .prepare(
          `SELECT d.date, d.map, p.name
           FROM dailies d JOIN players p USING (account_id)
           WHERE d.map ->> '$.MapId' = ? ORDER BY d.date DESC`
        )
        .all(mapId)
        .map((r) => ({
          player: String(r.name),
          date: String(r.date),
          map: JSON.parse(String(r.map)) as TmxMap,
        })),

    getLine(ref: LineRef): StoredLine | null {
      const row =
        "date" in ref
          ? db.prepare("SELECT data FROM lines WHERE date = ?").get(ref.date)
          : db.prepare("SELECT data FROM map_lines WHERE id = ?").get(ref.id)
      return row ? JSON.parse(String(row.data)) : null
    },

    getLineThumbnails(ref: LineRef): Thumbnails | null {
      const row =
        "date" in ref
          ? db
              .prepare("SELECT clear, blurred FROM lines WHERE date = ?")
              .get(ref.date)
          : db
              .prepare("SELECT clear, blurred FROM map_lines WHERE id = ?")
              .get(ref.id)
      return row ? (row as unknown as Thumbnails) : null
    },

    // The first puzzle saved for a date stays.
    saveLine(date: string, line: StoredLine, thumbnails: Thumbnails) {
      db.prepare("INSERT OR IGNORE INTO lines VALUES (?, ?, ?, ?, ?)").run(
        date,
        line.answer.uid,
        JSON.stringify(line),
        thumbnails.clear,
        thumbnails.blurred
      )
    },

    // Keeps a map's line for reuse and returns its freeplay round ID.
    saveMapLine(line: StoredLine, thumbnails: Thumbnails) {
      db.prepare("INSERT OR IGNORE INTO map_lines VALUES (?, ?, ?, ?, ?)").run(
        line.answer.uid,
        randomUUID(),
        JSON.stringify(line),
        thumbnails.clear,
        thumbnails.blurred
      )
      return this.getMapLineId(line.answer.uid)!
    },

    getMapLineId(uid: string) {
      const row = db
        .prepare("SELECT id FROM map_lines WHERE map_uid = ?")
        .get(uid)
      return row ? String(row.id) : null
    },

    savedMapLines: () =>
      db
        .prepare("SELECT map_uid FROM map_lines")
        .all()
        .map((r) => String(r.map_uid)),

    usedLineMaps: () =>
      new Set(
        db
          .prepare("SELECT map_uid FROM lines")
          .all()
          .map((r) => String(r.map_uid))
      ),

    saveLineOptions(options: MapOption[]) {
      db.prepare(
        "INSERT OR REPLACE INTO line_options (id, maps) VALUES (1, ?)"
      ).run(JSON.stringify(options))
    },

    // Every map that can be guessed.
    lineOptions(): MapOption[] {
      const row = db.prepare("SELECT maps FROM line_options").get()
      return row ? JSON.parse(String(row.maps)) : []
    },

    // Guesses of an account's daily game, null before the first one.
    getLineGame(accountId: string, date: string): string[] | null {
      const row = db
        .prepare(
          "SELECT guesses FROM line_games WHERE account_id = ? AND date = ?"
        )
        .get(accountId, date)
      return row ? JSON.parse(String(row.guesses)) : null
    },

    saveLineGame(
      accountId: string,
      date: string,
      guesses: string[],
      status: LineProgress["status"],
      now = Date.now()
    ) {
      db.prepare(
        `INSERT INTO line_games VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (date, account_id) DO UPDATE SET
           guesses = excluded.guesses, status = excluded.status,
           updated_at = excluded.updated_at`
      ).run(date, accountId, JSON.stringify(guesses), status, now)
    },

    // Finished games only. Equal points share a rank; who finished first is listed first.
    getLineLeaderboard(
      board: Board,
      date: string,
      accountId: string | null
    ): LineLeaderboard {
      const rows = db
        .prepare(
          `WITH games AS (
             SELECT account_id, updated_at, status = 'won' AS won,
                    json_array_length(guesses) AS guesses
             FROM line_games
             WHERE status <> 'playing' AND (?1 = 'all' OR date = ?2)
           ), totals AS (
             SELECT account_id, SUM(won * (?5 + 1 - guesses)) AS points,
                    COUNT(*) AS days, SUM(won) AS wins,
                    MAX(CASE WHEN won THEN guesses END) AS guesses,
                    MAX(updated_at) AS finished
             FROM games GROUP BY account_id
           ), ranked AS (
             SELECT *, RANK() OVER (ORDER BY points DESC) AS rank,
                    ROW_NUMBER() OVER (
                      ORDER BY points DESC, finished, account_id
                    ) AS pos,
                    COUNT(*) OVER () AS players
             FROM totals
           )
           SELECT r.*, p.name FROM ranked r JOIN players p USING (account_id)
           WHERE r.pos <= ?3 OR r.account_id = ?4
           ORDER BY r.pos`
        )
        .all(board, date, TOP, accountId, MAX_GUESSES)
      const toEntry = (r: (typeof rows)[number]): LineLeaderboardEntry => ({
        rank: Number(r.rank),
        name: String(r.name),
        points: Number(r.points),
        guesses: r.guesses === null ? null : Number(r.guesses),
        days: Number(r.days),
        wins: Number(r.wins),
        isMe: r.account_id === accountId,
      })
      const me = rows.find((r) => r.account_id === accountId)
      return {
        entries: rows.filter((r) => Number(r.pos) <= TOP).map(toEntry),
        me: me ? toEntry(me) : null,
        players: Number(rows[0]?.players ?? 0),
      }
    },

    getLeaderboard(
      board: Board,
      date: string,
      accountId: string | null
    ): Leaderboard {
      // SQLite takes the bare `map` and `date` columns from the row that holds MAX(score)
      const rows = db
        .prepare(
          `WITH totals AS (
             SELECT account_id, SUM(score) AS total, COUNT(*) AS days,
                    MAX(score) AS best, map, date
             FROM dailies WHERE (?1 = 'all' OR date = ?2)
             GROUP BY account_id
           ), ranked AS (
             SELECT *, RANK() OVER (ORDER BY total DESC) AS rank,
                    ROW_NUMBER() OVER (ORDER BY total DESC, account_id) AS pos,
                    COUNT(*) OVER () AS players
             FROM totals
           )
           SELECT r.account_id, r.rank, r.pos, r.players, r.total, r.days, p.name,
                  r.map, r.date,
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
        rollPath: sharePath(
          Number(r.map_id),
          scoreDaily(JSON.parse(String(r.map)), String(r.date))
        ),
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
