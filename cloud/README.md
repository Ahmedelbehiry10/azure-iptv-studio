# Watch party over the internet

The room on your own Cloudflare account. The rooms on the home network do not need it.

- `worker.js` runs on Cloudflare. One Durable Object keeps the room, the chat and the call. `room.js` has all of its rules, and nothing of Cloudflare.
- The film goes up once from the host to the Realtime SFU, which hands it to every guest that the host let in. It is encrypted on the way, but not from Cloudflare.
- An evening is watched in the app. The page of a link, which opens the app or offers it, comes from the one commit of this repository that `SOURCE` names, and is kept in KV.

## The free month

Cloudflare gives 1,000 GB a month of the SFU without charge. The room counts what the guests take, with a tenth added, and closes at 900 GB until the next month (`LIMIT` in `room.js`). The count is an estimate from what the host sends. Other apps on the same account are not in it.

## Setting it up

1. Make a Realtime SFU app and a KV namespace, and fill in `wrangler.jsonc`.
2. Make a host key: `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Only its SHA-256 goes in `KEY_HASH`. Never put the key in this repository.
3. `wrangler secret put SFU_SECRET`, then `wrangler deploy`.
4. In the app: Settings, Watching over the internet, then the address and the host key. They are tried, and kept in `party-cloud.json` in the data folder.

A shorter address: a second worker with a service binding to this one, `export default {fetch:(req,env)=>env.PARTY.fetch(req)}`. Both addresses lead to the same room, and the count of the month stays in one place.

Checks: `node --test tests/cloud.test.mjs`
