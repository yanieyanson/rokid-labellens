# LabelLens v1.1

LabelLens is a Rokid Glasses AIUI eyewear app for Spatial Joy 2026 (AI Track, international route). It reads a care label or hang tag and shows a monochrome-green HUD for two moments: laundry care at home, and a buy decision in a store.

This repository is an AIUI Global Studio project. Import the source into Studio. Do not treat it as a hosted web app.

## What it does

- **CARE**: telephoto close-up of a care label, retake if blurry, optional stain photo, then a glanceable wash headline such as `HAND WASH COLD` or `DRY CLEAN ONLY`.
- **TO BUY**: hang-tag read, then **BUY** or **THINK TWICE** from maintenance burden, fabric fragility, and stain risk, plus one short reason.

HUD: `#40ff5e` on `#000000`, 480 px width, high-contrast green text, and CARE / TO BUY results that fit on one screen. Errors use a CHECK label and a dashed green border.

## Import into AIUI Global Studio

1. Sign in at [https://aiui-global.rokid.com](https://aiui-global.rokid.com).
2. Create or open a project, then choose local import.
3. Import either:
   - this repository root (the folder that contains `app.json`), or
   - the unzipped contents of `release/labellens-aiui-studio.zip`.
4. Confirm `app.json` is at the imported root, not inside a nested folder.
5. Open **Preview** and use the full-screen / blank glasses target (about 480 × 352). The compact conversation target is too small for this HUD. Use temple-style controls or the on-screen buttons.

GitHub import, if you host this repo:

```text
Repository: <your GitHub URL>
Ref: <branch>
AIUI project directory: /
```

## Test in Studio Preview without glasses

Preview may not expose a real camera or LanguageModel. LabelLens keeps a labelled sample path for that case:

1. Open CARE.
2. Choose **Sample: cashmere sweater** or **Sample: cotton jeans**. The HUD shows `SAMPLE — not a live photo`.
3. Tap **Read label** and review the glanceable card. Use **Scan again**, **Add stain photo**, or **Back**.
4. Open TO BUY and run **Sample: cotton jeans** (**BUY**) and **Sample: suede jacket** (**THINK TWICE**).

Live capture uses:

```js
cameraContext.takePhoto({ mode: 'telephoto', quality: 'high' })
```

If the host rejects `mode`, LabelLens retries `{ quality: 'high' }`. A live photo is never replaced by sample text.

If `aix` is installed:

```bash
npm install
npx aix preview .
```

## Test on glasses with Hi Rokid

1. In Studio, use **Build & Review** and package the AIX resource.
2. On the phone, open **Hi Rokid**.
3. Go to **Settings → Developer Options → AIUI → Update glasses resource**.
4. Put the glasses on, open LabelLens, and run a short script:
   - CARE on one real care label, including retake if blurry.
   - Optional stain photo.
   - TO BUY on one hang tag.
5. Check readability in two lights. Take the glasses off after the session.

## Permissions

`app.json` declares only:

- `CAMERA` for care-label and stain photos
- `RECORD_AUDIO` for SpeechRecognition

Speech recognition uses the microphone permission already declared above. The app never reads a glasses serial number and never uploads photos.

## Local checks

```bash
npm test
npm run validate
npm run package
npx aix check .
```

`npm run package` writes `release/labellens-aiui-studio.zip` without `node_modules`, `.git`, tests, or docs.

## Runtime details still to verify in Studio Preview

- Whether `CameraContext.takePhoto` honours `mode: 'telephoto'`.
- Whether LanguageModel image input works in Preview, and whether those calls use credits.
- Simulator SpeechRecognition transcripts versus typed temple flow.
- Real-label OCR on glasses after Preview passes.

See `docs/aiui-dev-checklist.md` for the AIUI skill notes used to build this project.
