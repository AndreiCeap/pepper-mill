import { DatabaseSync } from "node:sqlite";
import { makeRow, matches, seal, slow, unseal, type Row } from "./hash.ts";
import { grind, pepper, throwAway } from "./mill.ts";

export function openDb(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  db.exec("CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY, salt TEXT NOT NULL, pepper INTEGER NOT NULL, sealed TEXT NOT NULL)");
  return db;
}
export const rows = (db: DatabaseSync) => db.prepare("SELECT name, salt, pepper, sealed FROM users ORDER BY name").all() as unknown as Row[];

export async function register(db: DatabaseSync, name: string, password: string): Promise<void> {
  if (!/^[a-z0-9_.-]{1,40}$/i.test(name)) throw new Error("a user name is letters, digits, dots, dashes and underscores");
  if (password.length < 8) throw new Error("use at least 8 characters");
  if (db.prepare("SELECT 1 FROM users WHERE name = ?").get(name)) throw new Error(`${name} is taken`);
  const p = await pepper(), r = makeRow(name, password, p.value, p.version);
  db.prepare("INSERT INTO users (name, salt, pepper, sealed) VALUES (?, ?, ?, ?)").run(r.name, r.salt, r.pepper, r.sealed);
}

export async function login(db: DatabaseSync, name: string, password: string): Promise<boolean> {
  const row = db.prepare("SELECT name, salt, pepper, sealed FROM users WHERE name = ?").get(name) as Row | undefined;
  const p = await pepper(row?.pepper); // an outage throws here. It must not look like a wrong password
  if (!row) { slow(password, "AAAAAAAAAAAAAAAAAAAAAA=="); return false; } // same work, so the time does not say which names exist
  return matches(row, password, p.value);
}

/** New pepper for everybody, without anybody logging in: only the outer layer changes. */
export async function rotate(db: DatabaseSync): Promise<{ users: number; version: number }> {
  const version = await grind(), fresh = await pepper(version), old = new Map<number, string>(), all = rows(db);
  for (const v of new Set(all.map((r) => r.pepper))) old.set(v, (await pepper(v)).value);
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const r of all) db.prepare("UPDATE users SET pepper = ?, sealed = ? WHERE name = ? AND sealed = ?").run(version, seal(unseal(r.sealed, r.name, old.get(r.pepper)!), r.name, fresh.value), r.name, r.sealed);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  // Only what no row uses any more. Somebody may have registered a moment ago.
  const used = new Set(rows(db).map((r) => r.pepper));
  for (const v of old.keys()) if (!used.has(v)) await throwAway(v);
  return { users: all.length, version };
}
