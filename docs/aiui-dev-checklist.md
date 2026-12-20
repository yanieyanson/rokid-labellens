# LabelLens AIUI skill checklist

Saved from the official Rokid `aiui-dev` skill and the BreezeLife `rokid-aiui-agent` skill on 20 Dec 2026. Use this on later LabelLens iterations before changing packaging, APIs, or the HUD.

Sources:

- https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-dev
- https://github.com/yodaos-project/AIUI/tree/main/samples/capabilities
- https://github.com/BreezeLife/rokid-aiui-agent-skill (`skills/rokid-aiui-agent/`)

## Project shape

- Import root contains `AGENTS.md`, `app.json`, `app.js`, and every declared Page.
- Pages are either one `.ink` file or a same-basename `.json` / `.wxml` / `.wxss` / `.js` set. Do not mix both for one route.
- Logic uses `export default { ... }`. Do not call `App()`, `Page()`, or `Widget()`.
- `.ink` blocks: `<script def>` JSON, `<script setup>` logic, `<page>` markup, `<style>` WXSS.
- Declare only used permissions. Names are case-sensitive.
- LabelLens uses `CAMERA` and `RECORD_AUDIO`. Speech recognition has no separate permission. Do not declare removed `SPEECH_RECOGNITION`.
- Use `agentWorkers`, never the removed `workers` field. LabelLens has no Worker.
- First `pages` entry is the default Page.

## Runtime APIs used by LabelLens

- Camera: `wx.media.createCameraContext().takePhoto({ mode: 'telephoto', quality: 'high' })`. Official samples also use `{ quality: 'high' }`. `ImageCapture.takePhoto()` documents `mode: 'telephoto'` for small text. Capture must run from a user interaction. Result shape from `CameraContext` is `{ data: ArrayBuffer, mimeType }`.
- Convert photo bytes with `wx.arrayBufferToBase64` into a `data:` URL. Reject empty image URLs.
- Vision: `LanguageModel.availability()`, `LanguageModel.create()`, `session.prompt()`. Image input is a user message with `text` and `image_url` parts. Destroy the session on unload.
- Speech out: `speechSynthesis.speak(new SpeechSynthesisUtterance(text))`. `lang` is currently ignored. `cancel()` is not exposed.
- Speech in: `new SpeechRecognition()` with `start` / `stop` / `abort`. Needs `RECORD_AUDIO`. Start from an interactive view.
- Storage: `localStorage.getItem` / `setItem` store strings. `wx.setStorageSync` JSON-serializes. LabelLens wardrobe uses `localStorage` with `JSON.stringify`.
- Navigation: `wx.navigateTo({ url })`, `wx.navigateBack()`.
- Do not call `navigator.getDeviceSerialNumber()`. Do not store raw photos remotely.

## HUD rules used in v1

Spatial Joy / kickoff display rules for this build:

- One green `#40ff5e` on `#000000`.
- Hierarchy by opacity: 100% / 60% / 40% / 8%.
- Canvas width 480 px. Cards 120–352 px high, then scroll.
- Type sizes 24 / 18 / 15 / 11 px.
- No second colour. No red error states. Errors use a label plus a dashed green boundary.

The current official `monochrome-green.md` also documents a newer beta luminance ladder (72 / 48 / 24 / 12 / 6) and a 480 × 352 reference canvas. LabelLens v1 follows the Spatial Joy numbers above, and still keeps the skill constraints: one hue, black floor, readable primary text, redundant state cues, no emoji.

## Interaction

- Temple / key codes on Rokid Glasses: `Enter` confirm, `Backspace` back, `ArrowUp` / `ArrowDown` move or scroll, `GlobalHook` temple tap.
- Keep a visible focus style. Do not remove all focus indication.
- `takePhoto()` and other capture calls need an interactive call site.
- Page lifecycle: `onLoad` → `onShow` → first frame → `onReady`. Clean up in `onUnload`. Hide does not automatically cancel promises.

## Camera → model → voice pattern

From BreezeLife `community-patterns.md`:

- Phases: idle → capturing → analyzing → result, plus cancel / retry.
- No photo means no vision request. Sample fixtures stay labelled and never silently replace a live photo.
- Give each capture / model / speech turn an operation id. After every await, drop stale results.
- On cancel, retry, or unload, invalidate ownership first, then release camera, session, and recognition handles.
- Keep handles off reactive `data`. Render phase, short result, and actions.

## Delivery checks

- Parse `app.json` and every `<script def>` block.
- Every declared Page resolves.
- Permissions match actual APIs.
- Search for `Page(`, `workers`, `SPEECH_RECOGNITION`, serial-number APIs, and paid third-party hosts.
- Package source for Studio import. Do not treat a zip or static check as glasses verification.
- Preview, Studio, and real glasses remain separate evidence levels.

## Still verify in AIUI Global Studio Preview

- Whether `CameraContext.takePhoto` honours `mode: 'telephoto'`.
- Whether LanguageModel image input works in Preview and whether it consumes credits.
- SpeechRecognition mock transcript behaviour in the simulator.
- Temple key mapping on the Preview host versus glasses.
- Real-label OCR on device after Preview passes.
