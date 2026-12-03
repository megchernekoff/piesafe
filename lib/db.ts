import { createClient } from '@libsql/client'

if (!process.env.TURSO_DATABASE_URL) throw new Error('TURSO_DATABASE_URL is not set')
if (!process.env.TURSO_AUTH_TOKEN) throw new Error('TURSO_AUTH_TOKEN is not set')

export const db = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
})

export async function initializeSchema() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS profiles (
      user_id              TEXT    PRIMARY KEY,
      display_name         TEXT,
      household_size       INTEGER NOT NULL DEFAULT 2,
      toddler_mode         INTEGER NOT NULL DEFAULT 0,
      toddler_age          INTEGER,
      dislikes             TEXT    NOT NULL DEFAULT '[]',
      dietary_restrictions TEXT    NOT NULL DEFAULT '[]',
      created_at           TEXT    NOT NULL DEFAULT (datetime('now')),
      updated_at           TEXT    NOT NULL DEFAULT (datetime('now')),
      digests_last_seen    TEXT
    )
  `)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS recipes (
      id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      user_id       TEXT NOT NULL,
      title         TEXT NOT NULL,
      description   TEXT,
      ingredients   TEXT NOT NULL DEFAULT '[]',
      instructions  TEXT NOT NULL DEFAULT '',
      source_url    TEXT,
      image_url     TEXT,
      tags          TEXT NOT NULL DEFAULT '[]',
      prep_time     INTEGER,
      cook_time     INTEGER,
      servings      INTEGER,
      toddler_notes TEXT,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(user_id) ON DELETE CASCADE
    )
  `)
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_recipes_user ON recipes(user_id)`)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS meal_plans (
      id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      user_id         TEXT NOT NULL,
      week_start_date TEXT NOT NULL,
      meals           TEXT NOT NULL DEFAULT '{}',
      rationale       TEXT,
      grocery_list    TEXT NOT NULL DEFAULT '[]',
      grocery_custom  TEXT NOT NULL DEFAULT '[]',
      grocery_checked TEXT NOT NULL DEFAULT '[]',
      prep_notes      TEXT,
      created_at      TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(user_id) ON DELETE CASCADE
    )
  `)
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_meal_plans_user ON meal_plans(user_id)`)
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_meal_plans_week ON meal_plans(user_id, week_start_date)`)
  // migrations for existing tables
  await db.execute(`ALTER TABLE meal_plans ADD COLUMN rationale TEXT`).catch(() => {})
  await db.execute(`
    CREATE TABLE IF NOT EXISTS meal_plan_days (
      id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      plan_id    TEXT NOT NULL,
      user_id    TEXT NOT NULL,
      day_number INTEGER NOT NULL,
      dinner     TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(plan_id, day_number)
    )
  `)
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_plan_days_plan ON meal_plan_days(plan_id)`)
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_plan_days_user ON meal_plan_days(user_id)`)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS gmail_tokens (
      user_id       TEXT PRIMARY KEY,
      access_token  TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      expiry        INTEGER NOT NULL,
      email         TEXT,
      created_at    TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS gmail_providers (
      id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      user_id    TEXT NOT NULL,
      domain     TEXT NOT NULL,
      name       TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, name)
    )
  `)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS email_digests (
      id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      user_id    TEXT NOT NULL,
      gmail_id   TEXT NOT NULL,
      sender     TEXT NOT NULL,
      subject    TEXT NOT NULL,
      date       TEXT NOT NULL,
      summary    TEXT NOT NULL DEFAULT '[]',
      saved      INTEGER NOT NULL DEFAULT 0,
      dismissed  INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS starter_recipes (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      title        TEXT NOT NULL,
      description  TEXT NOT NULL,
      category     TEXT NOT NULL,
      emoji        TEXT NOT NULL,
      color        TEXT NOT NULL,
      prep_time    INTEGER NOT NULL DEFAULT 10,
      cook_time    INTEGER NOT NULL DEFAULT 20,
      servings     INTEGER NOT NULL DEFAULT 4,
      ingredients  TEXT NOT NULL DEFAULT '[]',
      instructions TEXT NOT NULL DEFAULT '[]',
      tags         TEXT NOT NULL DEFAULT '[]',
      contains     TEXT NOT NULL DEFAULT '[]',
      active       INTEGER NOT NULL DEFAULT 1
    )
  `)

  await db.execute(`
    CREATE TABLE IF NOT EXISTS cooking_tips (
      id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      user_id    TEXT NOT NULL DEFAULT 'system',
      tip        TEXT NOT NULL,
      source     TEXT,
      submitter  TEXT,
      curated    INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  // Migrations — safe to re-run; errors mean the column already exists
  await db.execute(`ALTER TABLE profiles ADD COLUMN tour_complete INTEGER NOT NULL DEFAULT 0`).catch(() => {})
  await db.execute(`ALTER TABLE recipes ADD COLUMN notes TEXT`).catch(() => {})
  await db.execute(`ALTER TABLE cooking_tips ADD COLUMN submitter TEXT`).catch(() => {})
  await db.execute(`ALTER TABLE cooking_tips ADD COLUMN source TEXT`).catch(() => {})
  await db.execute(`ALTER TABLE cooking_tips ADD COLUMN curated INTEGER NOT NULL DEFAULT 0`).catch(() => {})
  await db.execute(`ALTER TABLE profiles ADD COLUMN kids_ages TEXT`).catch(() => {})
}
