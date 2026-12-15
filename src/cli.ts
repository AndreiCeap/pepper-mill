// npm run pepper -- setup | register <name> | login <name> | rotate | theft     (passwords come from stdin)
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { slow } from "./hash.ts";
import { main } from "./lib.ts";
import { grind } from "./mill.ts";
import { provision } from "./setup.ts";
import { guessPeppered, guessPlain, POPULAR } from "./theft.ts";
import { login, openDb, register, rotate, rows } from "./users.ts";

const stdin = () => readFileSync(0, "utf8").replace(/\r?\n$/, "");

main(import.meta.url, async ([cmd, name]) => {
  if (cmd === "setup") {
    await provision({ vault: "pepper-mill", agent: "pepper-mill", description: "Checks logins: reads the pepper", grants: [["pepper", ["read"]]] });
    process.loadEnvFile(".env"); // the ids that provision just wrote
    console.log(`pepper v${await grind()} generated inside 1Claw`);
    return 0;
  }
  const db = openDb("users.db");
  if (cmd === "register" && name) { await register(db, name, stdin()); console.log(`${name} registered`); return 0; }
  if (cmd === "login" && name) { const ok = await login(db, name, stdin()); console.log(ok ? `welcome, ${name}` : "wrong name or password"); return ok ? 0 : 1; }
  if (cmd === "rotate") { const r = await rotate(db); console.log(`${r.users} users moved to pepper v${r.version}, nobody had to log in. The old pepper is disabled`); return 0; }
  if (cmd !== "theft") throw new Error("usage: setup | register <name> | login <name> | rotate | theft");
  // Popular passwords for the same users, stored the usual way, for comparison. Made here, thrown away after.
  const ours = rows(db), usual = ours.map((r, i) => { const salt = randomBytes(16).toString("base64"); return { name: r.name, salt, hash: slow(POPULAR[i % POPULAR.length], salt) }; });
  console.log(`popular passwords in a usual table (salted scrypt): ${guessPlain(usual).length} of ${usual.length} found`);
  console.log(`your users.db, without the pepper:                  ${guessPeppered(ours).length} of ${ours.length} found`);
  return 0;
});
