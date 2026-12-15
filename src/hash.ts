// scrypt first, then the result is encrypted with the pepper. Pure: no database, no network.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export type Row = { name: string; salt: string; pepper: number; sealed: string }; // pepper: which version of it

export const slow = (password: string, salt: string) => scryptSync(password.normalize("NFKC"), Buffer.from(salt, "base64"), 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 });
const keyOf = (pepper: string) => new Uint8Array(hkdfSync("sha256", pepper, "", "pepper-mill v1", 32));

/** The user's name is bound in, so a row cannot be copied onto another account. */
export function seal(hash: Buffer, name: string, pepper: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", keyOf(pepper), iv).setAAD(Buffer.from(name));
  return Buffer.concat([iv, c.update(hash), c.final(), c.getAuthTag()]).toString("base64");
}
export function unseal(sealed: string, name: string, pepper: string): Buffer {
  const raw = Buffer.from(sealed, "base64"), d = createDecipheriv("aes-256-gcm", keyOf(pepper), raw.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(name));
  d.setAuthTag(raw.subarray(-16));
  return Buffer.concat([d.update(raw.subarray(12, -16)), d.final()]);
}

export function makeRow(name: string, password: string, pepper: string, version: number): Row {
  const salt = randomBytes(16).toString("base64");
  return { name, salt, pepper: version, sealed: seal(slow(password, salt), name, pepper) };
}
export const matches = (row: Row, password: string, pepper: string) => timingSafeEqual(unseal(row.sealed, row.name, pepper), slow(password, row.salt));
