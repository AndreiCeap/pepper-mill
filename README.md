# pepper-mill

> **Threat:** your user table leaks, and half the passwords in it are `sunshine`. **Result:** the thief cannot even test a guess.

**Password hashes with a pepper that the database does not have.** Salted scrypt slows a thief down, but popular passwords still fall. Here each hash is encrypted with a key made from a pepper in [1Claw](https://1claw.co). Take the database alone and you have noise.

![pepper-mill demo: log in, steal, rotate, and the stolen copy is dead](docs/demo.gif)

## How 1Claw is used

| What | File | 1Claw endpoint |
|---|---|---|
| The pepper, generated inside 1Claw | `src/mill.ts` `grind` | `POST /v1/vaults/:id/secret-rotate/pepper` |
| The app's agent can read `pepper`, nothing else | `src/setup.ts` | `POST /v1/agents`, `POST /v1/vaults/:id/policies` |
| Check a login with the version that its row was made with | `src/mill.ts` `pepper` | `GET /v1/vaults/:id/secret-version/pepper/<v>` |
| After a rotation, make the old pepper unreadable | `src/mill.ts` `throwAway` | `POST /v1/vaults/:id/secret-version-disable/pepper/<v>` |

## Run it

```bash
npm install
cp .env.example .env                              # your human 1ck_ key
npm run pepper -- setup
echo 'correct horse' | npm run pepper -- register ana
echo 'correct horse' | npm run pepper -- login ana
npm run pepper -- theft                           # ten popular passwords against your own table
npm run pepper -- rotate
```

**`rotate` needs nobody to log in.** The pepper is the outer layer, so every row is unwrapped and wrapped again in one transaction. Then the old version is disabled, and a database that was stolen last week stays shut, even for a thief who gets the app's key next week.

## Good to know

- **Your own old backups die with the old pepper.** Make a fresh backup right after `rotate`.
- Somebody who has the database *and* a working agent key is back to guessing against scrypt. Deactivate the agent and rotate.
- No 1Claw, no login: an outage is an error, never "wrong password". Each login fetches the pepper. A busy site would keep it in memory for a few minutes, at the price of it being in memory.
- The table in `theft` is a comparison made on the spot: popular passwords for your users, stored the usual way.
- Run `rotate` from one place at a time.

## Tests

```bash
npm test          # rows cannot be swapped, rotation keeps logins, an old copy stays dead
npm run smoke     # one live login, rotation, login
```

Needs Node 22.18+, uses `node:sqlite` and `node:crypto`. MIT.
