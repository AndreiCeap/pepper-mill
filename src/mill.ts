// The pepper lives in 1Claw at "pepper". Every row says which version of it was used.
import { client, env, must, uuid } from "./lib.ts";

const PATH = "pepper", vaultId = () => uuid(env("ONECLAW_VAULT_ID"), "ONECLAW_VAULT_ID");

/** 1Claw generates the value. Needs the owner's key: the app's agent can only read. */
export async function grind(): Promise<number> {
  const c = client("ONECLAW_API_KEY");
  const there = must(await c.secrets.list(vaultId(), PATH, { latest: true }), "look for the pepper").secrets.some((s) => s.path === PATH);
  if (!there) must(await c.secrets.set(vaultId(), PATH, "pending", { type: "generic" }), "create the pepper"); // rotateGenerate needs an existing path
  must(await c.secrets.rotateGenerate(vaultId(), PATH, { length: 64, charset: "hex" }), "generate the pepper");
  return latest();
}

export async function latest(): Promise<number> {
  const { versions } = must(await client("ONECLAW_API_KEY").secrets.listVersions(vaultId(), PATH), "find the newest pepper");
  return Math.max(...versions.map((v) => v.version));
}

/** Fetched when needed. The app keeps it for one request, never in a file. */
export async function pepper(version?: number): Promise<{ value: string; version: number }> {
  const c = client("ONECLAW_AGENT_API_KEY");
  const s = must(version ? await c.secrets.getVersion(vaultId(), PATH, version) : await c.secrets.get(vaultId(), PATH), "fetch the pepper");
  return { value: s.value, version: version ?? s.version };
}

/** After this, nobody can use that pepper again: not with a stolen database, and not with a stolen backup either. */
export async function throwAway(version: number): Promise<void> {
  must(await client("ONECLAW_API_KEY").secrets.disableVersion(vaultId(), PATH, version), `disable pepper v${version}`);
}
