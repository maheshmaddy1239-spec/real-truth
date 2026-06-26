# TruthBite Live v2 — Live MVP

This package upgrades the earlier static demo into a live prototype.

## What works now

### Live listening
Open the app in Chrome, click **Start Listening**, and play any video aloud. The app uses browser speech recognition to create a live transcript.

### Live claim detection
The app detects likely factual claims using rule-based signals:
- numbers
- percentages
- dates
- "increased", "reduced", "doubled"
- "highest", "lowest", "always", "never", etc.

### AI fact-check backend
If deployed on Netlify with `OPENAI_API_KEY`, the app calls:
`/.netlify/functions/check-claim`

The backend sends the detected claim to the OpenAI Responses API and returns:
- verdict
- confidence
- evidence summary
- source names/domains
- risk rating

If no API key is configured, the app still runs in fallback demo mode.

## What this does NOT yet do

It does not directly capture internal audio from Instagram/YouTube mobile apps.

For true browser-tab capture and overlay, the next product step is a Chrome extension.

## How to deploy on Netlify

1. Upload this folder to GitHub.
2. Connect the GitHub repo to Netlify.
3. In Netlify, go to:
   Site configuration → Environment variables
4. Add:
   `OPENAI_API_KEY`
5. Optional:
   `OPENAI_MODEL`
6. Deploy.
7. Open the deployed site in Chrome desktop.
8. Play a video on speaker and click **Start Listening**.

## Recommended MVP demo flow

1. Open a YouTube debate/interview/news clip.
2. Open TruthBite Live v2 in another tab/window.
3. Click **Start Listening**.
4. Let the video audio play through speakers.
5. The app will generate live transcript lines.
6. Detected claims will be auto-queued and checked.

## Production upgrade path

### Phase 1 — Current package
Browser speech recognition + AI claim check.

### Phase 2 — Better transcription
Replace browser speech recognition with audio chunks sent to a backend transcription API.

### Phase 3 — Uploaded video analysis
Allow users to upload a video and generate a full claim report.

### Phase 4 — YouTube link analysis
Extract transcript/audio from a YouTube URL and run claim-level analysis.

### Phase 5 — Chrome extension
Capture browser tab audio, run low-latency transcription, and overlay fact-check results directly on top of the video.

## Legal/product safeguards

- Show "AI assessment", not "absolute truth".
- Always display confidence and source trail.
- Use human review for high-impact claims.
- Avoid saving raw user audio unless clearly disclosed.
- Have a trusted source whitelist.
