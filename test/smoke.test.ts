// The one live test (ONECLAW_SMOKE=1), after `npm run pepper -- setup`. About 15 API calls. Uses a database in memory.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pepper } from "../src/mill.ts";
import { login, openDb, register, rotate, rows } from "../src/users.ts";

test("live: log in, rotate the pepper, log in again", { skip: process.env.ONECLAW_SMOKE !== "1" }, async () => {
  const db = openDb(":memory:");
  await register(db, "ana", "sunshine");
  const before = rows(db)[0].pepper;
  assert.equal(await login(db, "ana", "sunshine"), true);
  await rotate(db);
  assert.equal(await login(db, "ana", "sunshine"), true);
  assert.equal(await login(db, "ana", "moonshine"), false);
  await assert.rejects(pepper(before), /410/);
});
