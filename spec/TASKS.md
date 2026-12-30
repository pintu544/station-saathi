# TASKS — Station Saathi

## Slice 1 — simulator and ops board
- [x] Simulate slots and prove legal transitions, hazard blocking and closure guards with node:test.
- [x] Wire station grid, telemetry, injector, partner panel and timeline. Verify the production build and desktop and mobile interactions.
- [x] Complete an independent adversarial review, fix critical issues and recheck.

## Slice 2 — Hindi intake
- [x] Fix review findings on hazard matching, repeat and closed incidents, telemetry color and fault labels. 30 tests, build and desktop and 360px telemetry checks passed.
- [x] Parse and validate bilingual reports, prove safety precedence and incident history in tests.
- [x] Wire the Hindi voice and text panel, warning, board selection and server-only Sarvam status. Verify supported and fallback paths.
- [x] Complete independent QA and recheck tests, production build and browser views.

## Slice 3 — diagnosis and guided remote fix
- [x] Verify server-only Nebius status with absent and configured keys, no provider traffic and no client secret.
- [x] Test telemetry diagnosis, approved step order, per-step simulator evidence, failure escalation and safety interruption.
- [x] Check Hindi guidance and labelled fallback on desktop and at 360px, including recovery and escalation.
- [x] Complete independent adversarial QA, address critical issues and rerun tests and production build.

## Slice 4 — technician dispatch and verified fix
- [x] Test roster ranking, one-tap approval, assignment conflicts and guarded job completion.
- [x] Verify the four closure checks, failure and retry, hazard holds, stale events and report accuracy.
- [ ] Check dispatch, job card, local previews, both verification paths and closure report in Chromium at desktop and 360px.
- [ ] Run independent adversarial QA, resolve critical findings and repeat tests and production build.

## Later slices
- [ ] Slice 5 — prepare demo, screenshots, presentation and Spaces pack. Submit only on Pintu’s go.

Each slice requires tests, live checks and independent QA before the next slice.

## Slice 1 verification — 30 December 2026
- Node 24.22.1 ran 26 passing tests via npm test. The Next.js 16.5.3 production build prerendered the root page.
- Chromium exercised injection, filter counts, slot selection, stage progression, reopening, incident navigation and reset. Desktop, tablet and emulated mobile screenshots were inspected.
- Independent QA found a misleading safety label in the list, replaced alert timestamps and a verification guard accepting inherited values. Rechecks passed after fixes. All three hazards now hold at Safety and keep previous alerts in the expanded history.

## Slice 2 verification — 30 December 2026
- Node 24.22.1 passed 40 tests. Next.js 16.5.3 built the static board and dynamic Sarvam status route. The live route returned uncached missing-key status. Tests covered the configured stub. The key name was absent from client assets.
- Chromium checked telemetry, mobile and desktop intake, validation, history, routine-to-hazard interruption and blocked overrides. Speech events were simulated for Hindi success, denial, startup error and cancellation. No live microphone or Sarvam transcription was tested.
- Independent QA found an ongoing smoke report misread as negated. Fixed it and rechecked slot isolation, blocked progression, negated lists, ambiguous ranges, a new hazard following an existing one and the immediate warning at 360×790.
- Independent Chromium recheck passed with no outstanding critical findings. Simulated configured and unreachable Sarvam status responses retained text fallback.

## Slice 3 verification — 30 December 2026
- Node 24.22.1 passed 49 tests. The Next.js 16.5.3 production build passed. The live Nebius status route returned uncached missing-key fallback. Unit tests exercised configured and blank keys. The key name was absent from the client assets.
- Chromium at 1366×940 and 360×790 exercised the Hindi controls, keyboard activation, low-voltage recovery to Verifying, failed verification, persistent zero current to Escalated, early escalation, hazard interruption and Hindi intake. Simulated configured and unreachable status responses preserved the local guide. Injected provider steps were ignored.
- Independent QA found two ongoing-smoke phrases incorrectly treated as denials, evidence lost on reassessment and history collapsing on recovery. Fixed all three. Independent Chromium rechecks confirmed the safety hold, ordinary negation, retained 39.2 V evidence and expanded history.

## Approved Sarvam extension
### Voice 1 — Hindi report intake
- [x] Replace status stub and wire bounded Saaras upload, stop/send, cancel, editable transcript and labelled fallbacks. Verify request contract, bad audio, denial, timeouts, absent key, malformed responses, draft preservation and cancellation.
- [x] Run npm test and npm run build, inspect desktop and 360px recording and errors in Chromium, obtain fresh adversarial QA and fix critical findings. Record evidence. Pintu approved both slices together.
### Voice 2 — Hindi warning playback
- [x] Wire warning-only Bulbul synthesis and play/stop at intake and isolated slots. Verify allowed prompts, malformed audio, missing key, playback failure, labelled browser fallback and cleanup.
- [x] Repeat tests, build, desktop and mobile checks and fresh adversarial QA. Resolve critical findings, check client assets for leaks and document actual verification including any untested live paths.

Approved improvements 30 Dec: OpenStreetMap, Twilio WhatsApp/SMS alert, Azure Vision photo check (like KhataScan), Neon new if required (Pintu provides), Sarvam+Gnani voice, lost-swap money counter.

### Voice 1 verification · 30 December 2026
- All 64 tests and the production build passed. Chromium at 1366×820 and 360×820 exercised a synthetic microphone, real MediaRecorder WebM capture, controlled transcription, permission denial, cancellation, edits in flight, draft navigation, empty results, immediate warning and explicit submission. At 25 seconds capture stopped and waited for a manual send.
- Independent QA found insufficient validation of malformed audio and draft loss on navigation. Strengthened container checks, mapped provider audio rejection to 415 and kept the draft until submission or reset. Repeated the tests, build and browser checks. No live Sarvam request or physical microphone was used.

### Voice 2 verification · 30 December 2026
- All 69 Node tests and the Next.js production build passed. The client asset scan found no Sarvam key name, subscription header or upstream hostname.
- Chromium at 1366×820 and 360×820 exercised both warnings, playback and stop, denied recording, draft edits, missing-key fallback, mock browser speech start and failure, corrupted media, switching slots, playback cancellation and URL cleanup. The existing dispatch and verified recovery browser checks also passed at both widths.
- Independent review found keyboard focus loss on browser playback, a disappearing replay option, faint control borders and an implausibly short silent WAV accepted as a warning. Fixed and checked keyboard Stop and replay, strengthened borders and rejected all-silent or sub-half-second warning audio. The WAV checks cannot verify spoken content.
- The full production route flow passed locally with a synthetic Chromium microphone and a controlled upstream response for one transcription and both warning requests. No local Sarvam key was present. Real recognition accuracy, synthesized Hindi audio and physical microphone behavior remain unverified.

## Approved operations improvements 1 and 6 · 30 December 2026
Pintu approved implementation of both slices together.
- [x] 1 — Switch between grid and OpenStreetMap, select filtered pins, see an assigned route and handle unavailable tiles. Verify geometry, assignment lifecycle, desktop and mobile interaction, tests, build and independent review.
- [x] 6 — Add a labelled lost-swap estimate with visible inputs and simulated downtime. Verify arithmetic, time jumps, closure, retry and reset with tests, production build, desktop and mobile checks and fresh review.

### Map verification · 30 December 2026
- All 72 Node tests and the Next.js production build passed. Chromium at 1366px and 360px rendered real OSM tiles and repeated the flow with blocked tiles. This VM’s proxy certificate required a test-only Chromium trust override for live requests. The application uses normal browser HTTPS.
- Confirmed filter alignment, keyboard pin selection, alternate technician approval, route focus, smoke cancellation and reset. Independent review caught a selected healthy slot hiding the station’s priority incident and poor focus contrast on unavailable tiles. Fixed both, added a pin and list regression check and repeated verification.

### Estimate verification · 30 December 2026
- All 74 Node tests and the production build passed. Tests include fractional hours, alternate rates, safety holds, reopening, replacement, reset and frozen estimates for remote and field repairs. Three tests detected floating-point drift. Multiplying by the hourly amount before dividing by milliseconds per hour fixed the discrepancies.
- Chromium at 1366px and 360px confirmed per-second changes, unreported slots, the two-minute verification jump, a frozen closure amount across navigation, reset and failed verification. Repeated the map flow with blocked tiles on the combined build. Fresh independent review found no critical issues or warnings.
- The Impeccable detector reported style advisories and flagged an existing photo preview whose source is set by an effect. Chromium verified both decoded local previews and closure photos. DESIGN.md is newer than the generated sidecar.

## Approved diagnosis and history · 30 December 2026
Pintu approved both slices together.
- [x] Replace Nebius stub with validated ranking and labelled fallback. Verify normal, malformed, unsafe, timeout and missing-key paths, production build, both browser widths and independent QA.
- [ ] Save and list simulated incidents with Neon, closed-only MTTR and labelled local fallback. Verify deduplication, failures, reset, reload, browser layouts, tests, build and independent QA.

### Diagnosis verification
77 Node tests and production build passed. Chromium at 1366px and 360px showed the missing-key fallback and controlled upstream rankings for voltage and current. Smoke interrupted the guide. A shared request helper initially broke Sarvam content types and was fixed before rechecking. Independent review identified incomplete completion validation. Enforced a final stop and string content, added regressions and reused successful rankings per assessment. No live authenticated Nebius call.

## Approved continuation · 30 December 2026
Pintu approved these improvements together. Each slice requires Node tests, production build, desktop and mobile Chromium and independent review.
- [x] 8 and 9 — Seed mixed reports once, preserve user work, verify automatic samples and reopening on both recovery paths.
- [x] 4 and 5 — Check individual evidence photos and append OCR to editable intake. Exercise opt-in, service failures, cancellation and malformed responses.
- [x] 3 — Send a fixed escalation only on explicit submission and track Twilio delivery. Verify mocked request, status, missing config, wrong targets and abuse limits. No real SMS.

8 and 9 passed 88 Node tests, production build, 1366px and 360px Chromium including both closure paths, reset, safety interruption and mixed batch. Independent review found the missing-window test passed via an older timestamp. Corrected the regression and repeated tests and build.

4 and 5 passed 92 Node tests, production build and 1366px and 360px Chromium. Verified recovery and on-site photos, uncertain tags, OCR cancellation, edits in flight, hazard preview, explicit submission and missing credentials. Independent review found a truncated JPEG could reach the upstream service. Tightened container checks, added regressions and repeated tests, build and browser flows. No live Azure calls.

3 passed 98 Node tests and the Next.js production build. Chromium at 1366px and 360px passed the improvements, dispatch, warning and voice scripts. SMS requests were intercepted in the browser and Twilio transport was mocked in Node. No real SMS. Independent review found pending delivery status disappeared on another hazard. Preserved receipts per event, required explicit consent at the route and repeated tests including the interruption case. The simulator has no operator authentication. Keep credentialed instances private. No live provider delivery or OCR accuracy verified.

The client asset scan found no Twilio or Azure credential names, subscription header or Twilio API host. Impeccable flagged style advisories and the existing effect-set preview source. Chromium confirmed the local images decoded and were visible. DESIGN.md remains newer than its generated sidecar.
