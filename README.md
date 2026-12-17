# Slack for RayNeo iO (rapp)

Slack mentions/DMs inbox for the RayNeo iO smart glasses, built with
RayNeo Park's TypeScript **rapp** SDK (`@rayneo/rapp-pack` 1.0.0, npm).
It reuses the exact same backend as the Meta Ray-Ban Display app:
`https://slack-glasses-server.onrender.com` — Slack tokens stay on that
server, never in this app.

Scaffolded 2026-12-16, ahead of the glasses arriving (~2026-12-23).
**Status: typechecks and packages into a development-signed `.rpk` on
Linux. Not yet run on glasses, a phone Host, or the emulator.**

## What it does

- **Glasses scene** (`src/SlackScene.ts`): list of mentions/DMs
  (author · channel · time, 2-line preview), scroll-wheel/focus
  navigation, tap to open. Detail view with full text and actions:
  - **Reply** — voice dictation via `speechRecognition` (glasses mic if
    available), transcript shown for confirmation, then sent.
  - **Mark read** — syncs to Slack via the server.
  - **Dismiss** — removes from inbox locally and on the server.
  - **Back**.
  - Auto-refresh every 60s (server caches 45s).
- **Phone scene** (`src/PhoneScene.ts`): one-time entry of the shared
  reply key (`REPLY_KEY` on the server). Stored in app storage on the
  phone — **never hardcoded**, so the `.rpk`/source contain no secrets.
  Without it, the inbox still works; reply/mark-read/dismiss prompt to
  set it.

## Build

Requires Node 22.18+ (22.x) or 24.11+.

```sh
npm install
npm run check   # manifest + TypeScript + UI rules
npm run build   # -> build/slack-rayneo-io.rpk (development-signed)
```

Verified on this Linux VM (Node 24.22.1): `check` passes, `lint` reports
no missing permissions, `build` produces a 6.7 KB dev-signed `.rpk`.

## Getting it on the glasses (once they arrive)

The app runs inside the **RayNeo AI companion app** (the "Host") on the
phone, which drives the glasses display over Bluetooth. Two routes:

1. **Dev push (best for iterating):** phone and computer on the same
   network, then in this directory:
   ```sh
   npm run dev
   ```
   A pairing QR appears in the terminal/browser. In the RayNeo AI app,
   open Developer Mode / DevTool → **Project live updates** → **Scan
   project QR code**, confirm computer/project/capabilities, pick the
   glasses as display target. Every save recompiles, pushes, restarts.
2. **Manual import:** transfer `build/slack-rayneo-io.rpk` to the phone
   and import it into the RayNeo AI app (Developer Mode), choose the
   glasses display target, open the app. Bump `version` in
   `manifest.json` (e.g. `0.1.0+2`) for updates to install over the old.

First launch: grant network (at install) and microphone (first reply)
permissions when prompted, then open the app's phone page and enter the
reply key once.

Note: the Render free tier spins down after ~15 min idle, so the first
inbox load can take 30–60s (weekday keep-warm hook mitigates work
hours). The list shows a "retrying" status rather than failing blank.

## Verified vs assumed

Verified (from the SDK's bundled English docs in
`node_modules/@rayneo/rapp-pack/docs/en-us/`, the npm package, and
actually running the tooling):

- rapp apps are TypeScript, run in the phone Host, render to glasses;
  declarative components (`Column/Row/Text/Button/LazyColumn/Scroll/
  Navigation/Tab/TextField/...`), reactive `state()`, focus + click
  input, `onInputEvent` for raw key/touch.
- `fetch` to external HTTPS works, gated by manifest `networkHosts`
  allowlist (exact hosts, no wildcards) + `network` permission.
- `speechRecognition` API exists (phone or glasses source, `en-US`
  supported format, mic permission, provider configured by Host).
- `storage` JSON key-value (256 keys / 128 KiB) for the reply key.
- `rapp init/check/build` run on Linux; build auto-development-signs.
- Live backend shape confirmed against the real inbox endpoint
  2026-12-16 (`{live, messages:[{id,kind,channel,author,text,time,
  channelId,ts,unread}]}`).

Assumed / untested (needs hardware):

- Glasses viewport ~540×220 logical px (from the SDK template's
  defaults; layout uses `onResize` width/height, but fixed heights for
  list/detail areas may need tuning on device).
- Scroll wheel maps to focus movement and tap to click/confirm in the
  Host renderer (docs describe directional navigation + Confirm;
  iO-specific mapping not documented in the bundled docs).
- Speech recognition actually available with glasses source in the US
  RayNeo AI app, and its accuracy/latency.
- Phone scene (`scenes.phone: "flexible"`) presentation and TextField
  keyboard behavior in the Host.
- Manual `.rpk` import UI path in the RayNeo AI app (docs say "import
  into the matching Host" without step-by-step; dev-push QR flow is
  documented in detail).
- Emulator: Lite/Studio desktop emulators are documented for
  Windows/macOS (lvgl_host); no Linux build found in the bundled docs,
  so no emulator testing was done here. Dev push from this VM should
  still work once a phone Host is on the same network — but the VM
  isn't on Ames's home LAN, so in practice he'll run `npm run dev`
  from his own computer or we transfer the `.rpk`.

## Open questions

- Does the Host require a RayNeo account / Developer Mode toggle before
  dev push or `.rpk` import? (App Store notes say Developer Mode is in
  the RayNeo AI app; exact steps TBD on arrival.)
- Read-aloud (TTS) on iO: not implemented here; check for a TTS API in
  the SDK once basic flow works (audio playback exists; no TTS found in
  a quick docs scan).
- Background refresh / notifications when app isn't open: rapp has
  scheduled jobs (`docs/en-us/foundation/jobs.md`) — unexplored.
- Store submission (RayNeo Park) needs signed release + public key +
  review; not needed for personal use.

## Layout

```text
manifest.json        app id com.amesplant.slackio, permissions, networkHosts
src/main.ts          starts glasses + phone scenes
src/SlackScene.ts    glasses inbox UI
src/PhoneScene.ts    reply-key entry (phone)
src/api.ts           backend calls + key storage
src/config.ts        backend URL; key placeholder note (no secrets)
res/                 icon + strings
build/               generated; slack-rayneo-io.rpk after npm run build
```
