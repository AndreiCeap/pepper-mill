// What does a thief get out of the database file alone? Tries the world's most popular passwords on your own rows.
import { timingSafeEqual } from "node:crypto";
import { slow, type Row } from "./hash.ts";

export const POPULAR = ["123456789", "password", "12345678", "qwerty123", "1q2w3e4r", "iloveyou", "sunshine", "princess", "football", "letmein1"];

/** A table with plain salted scrypt, as most apps have it: every guess can be checked. */
export function guessPlain(rows: { name: string; salt: string; hash: Buffer }[]): string[] {
  return rows.filter((r) => POPULAR.some((p) => timingSafeEqual(slow(p, r.salt), r.hash))).map((r) => r.name);
}
/** Our table: the best a thief can do without the pepper is compare a guess with ciphertext. */
export function guessPeppered(rows: Row[]): string[] {
  return rows.filter((r) => POPULAR.some((p) => Buffer.from(r.sealed, "base64").includes(slow(p, r.salt)))).map((r) => r.name);
}
