import { test } from "node:test";
import assert from "node:assert/strict";
import { mockApi, VAULT } from "./mock.ts";
import { makeRow, matches, slow } from "../src/hash.ts";
import { guessPeppered, guessPlain } from "../src/theft.ts";
import { login, openDb, register, rotate, rows } from "../src/users.ts";

const V = `/v1/vaults/${VAULT}`, P: Record<number, string> = { 2: "ab".repeat(32), 3: "cd".repeat(32) };

/** A fake 1Claw with pepper v2, and v3 after a rotation. */
function world() {
  const state = { newest: 2, disabled: new Set<number>() };
  const read = (v: number): [number, unknown] => (state.disabled.has(v) ? [410, { detail: "disabled" }] : [200, { value: P[v], version: v }]);
  const calls = mockApi({
    [`GET ${V}/secrets/pepper`]: () => read(state.newest),
    [`GET ${V}/secret-version/pepper/2`]: () => read(2), [`GET ${V}/secret-version/pepper/3`]: () => read(3),
    [`GET ${V}/secrets`]: () => [200, { secrets: [{ path: "pepper" }] }],
    [`POST ${V}/secret-rotate/pepper`]: () => { state.newest = 3; return [201, {}]; },
    [`GET ${V}/secret-versions/pepper`]: () => [200, { versions: Array.from({ length: state.newest }, (_, i) => ({ version: i + 1 })) }],
    [`POST ${V}/secret-version-disable/pepper/2`]: () => { state.disabled.add(2); return [204, null]; },
  });
  return { state, calls };
}

test("right password in, wrong password and unknown name out", async () => {
  world();
  const db = openDb(":memory:");
  await register(db, "ana", "password");
  assert.equal(await login(db, "ana", "password"), true);
  assert.equal(await login(db, "ana", "Password"), false);
  assert.equal(await login(db, "nobody", "password"), false);
  await assert.rejects(register(db, "ana", "password"), /taken/);
  await assert.rejects(register(db, "bob", "short"), /8 characters/);
});

test("a stolen usual table falls to popular passwords, this one does not", () => {
  const salt = Buffer.alloc(16, 1).toString("base64");
  assert.deepEqual(guessPlain([{ name: "ana", salt, hash: slow("password", salt) }]), ["ana"]);
  assert.deepEqual(guessPeppered([makeRow("ana", "password", P[2], 2)]), []);
});

test("without the right pepper a row cannot even be checked, and rows cannot be swapped between users", () => {
  const row = makeRow("ana", "password", P[2], 2);
  assert.equal(matches(row, "password", P[2]), true);
  assert.throws(() => matches(row, "password", P[3]));
  assert.throws(() => matches({ ...row, name: "admin" }, "password", P[2]));
});

test("rotation keeps every login working and disables the old pepper last", async () => {
  const { state, calls } = world(), db = openDb(":memory:");
  await register(db, "ana", "password"); await register(db, "bob", "sunshine");
  const stolen = rows(db);
  assert.deepEqual(await rotate(db), { users: 2, version: 3 });
  assert.ok(rows(db).every((r) => r.pepper === 3));
  assert.ok(state.disabled.has(2));
  assert.ok(calls.at(-1)!.key.includes("disable"));
  assert.equal(await login(db, "bob", "sunshine"), true);
  const backup = openDb(":memory:");
  for (const r of stolen) backup.prepare("INSERT INTO users VALUES (?, ?, ?, ?)").run(r.name, r.salt, r.pepper, r.sealed);
  await assert.rejects(login(backup, "bob", "sunshine"), /410/); // an old copy is dead for good
});

test("an outage is an error, not a wrong password", async () => {
  world();
  const db = openDb(":memory:");
  await register(db, "ana", "password");
  mockApi({ [`GET ${V}/secret-version/pepper/2`]: () => [400, { detail: "down" }] });
  await assert.rejects(login(db, "ana", "password"), /HTTP 400/);
});
