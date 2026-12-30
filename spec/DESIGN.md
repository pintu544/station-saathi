# DESIGN — Station Saathi

## Architecture
The Next.js App Router page hosts an in-memory client reducer. Fixture data and injector events feed a pure simulation. Only the incident machine transitions incidents. The view selects telemetry, station health, Hindi partner message and chronological events from the same state.

## Data model
A station has an ID, locality and slots with simulated telemetry. A report identifies a station, slot, symptoms and time. Incidents append events and carry a safety flag. The board reflects the worst active slot per station.

## Contracts
GET / renders the board. GET /api/nebius and GET /api/sarvam each return { mode: "fallback", reason: "missing-key" | "stub" } without caching. No network mutation API. Inject by station, slot and enumerated fault. Reported → Safety → Diagnosing → RemoteFix → Escalated → OnSite → Verifying → Closed or Reopened. Reopened returns through Safety. Safety holds hazards. Close requires four explicit evidence checks.

## Partner intake
A Hindi report panel accepts editable hi-IN speech when supported and always accepts text. Preview the station ID or locality, slot, matched simulator symptoms and safety. Require an unambiguous fixture target and supported fault. Warn immediately on a hazard. On confirmation, parse again and use the existing incident machine. Preserve the transcript in memory. Hazards take priority over routine symptoms. Browse the updated slot in the board.

## Slice 3 playbooks
Diagnosing matches the simulator error code and readings to an in-code rule. Show the original evidence alongside live readings and keep every recheck in the incident timeline. The only guided actions request simulated telemetry. No user text or provider response supplies step content. The Nebius stub checks NEBIUS_API_KEY on the server and always labels local fallback.
RemoteFix → Verifying on a healthy recheck, never straight to Closed. The low-voltage fixture recovers on the second sample. No current persists through both samples and goes to Escalated. Partners can stop early to escalate. Keep the safety interrupt active throughout. Missing or inconsistent readings cannot authorize a playbook.

## Slice 4 dispatch and recovery
Follow the Field Service mobile work order pattern (research.md). Keep a single record in the details pane. Escalated shows a simulated draft for the nearest free technician with the required skill and part. Show other candidates and blockers. Recheck eligibility on approval. Reserve through field verification. A hazard cancels the job and holds Safety.
OnSite requires checked tasks and two decodable local images. Use native controls, local previews and no network writes. A completed card restores simulated baseline readings. Remote fixes enter the same verification view with one photo required. Sample the fixture at 0, 1 and 2 simulated minutes in one run. Record swap result and human attestation of the partner’s verbal confirmation. No microphone required. Derive closure from this attempt alone. Preserve the report in the slot until replacement or reset. Failure records a reason, clears evidence and returns via Safety. No generic stage skipping.

## Key decisions
The partner app groups assets and tickets (see research.md). Pair station selection with the slot and timeline. Use English ops labels, Devanagari partner feedback and text beside status colors. In-memory fixtures allow deterministic reset without persistence. Playbooks stay in code. The model cannot author steps.

## Risks
1. A later ordinary fault might mask a hazard. Latch isolation and prioritize critical slots.
2. Simulated readings might appear real. Label the board and injector and keep all data local.
3. Narrow layouts might hide the selected incident. Move focus to details and provide a return path.

## Approved Sarvam extension · supersedes the status-only contract
- GET /api/sarvam reports configuration only. Route handlers read SARVAM_API_KEY and send api-subscription-key to fixed Sarvam URLs. No caching, redirects, raw provider errors or secret values in responses.
- POST /api/sarvam/stt accepts one bounded multipart file. Validate size and audio format. Forward file, saaras:v4, mode transcribe and language_code hi-IN to /speech-to-text. Return JSON { transcript }. Use MediaRecorder plus explicit cancel and stop/send. Keep labelled browser dictation as a separate choice when unavailable. No automatic microphone retry.
- POST /api/sarvam/tts accepts a fixed warning identifier and, for isolation, a valid slot and hazard. Render the same approved Hindi message as the UI. Send text, language_code hi-IN, bulbul:v3, shubh and WAV to /text-to-speech. Validate and decode audios[0] into audio/wav. Never proxy arbitrary text.
- Return safe error codes with 4xx for invalid uploads or throttling and 5xx for configuration, provider or timeout failures. Bound input before parsing and reject cross-site browser submissions.
- Follow Station Partner’s asset and ticket context. Keep the record control by the draft, and playback beside each warning. Preserve Hindi alerts, native buttons and live status text.
- Risks include stale recordings, blocked playback and misleading success. Release tracks, abort stale work and revoke media URLs. Label Hindi browser speech fallback, handle its errors, and report playing only after playback starts. No audible overlap with recording.

## Operations improvements 1 and 6
- Following Field Service’s schedule board, switch between the grid and a numbered map with a matching locality list. Reuse the health filter, priority slot, selection and narrow-screen details navigation. The job card opens the route for its specific slot.
- Fixed Delhi overview and a closer job view use browser GET https://tile.openstreetmap.org/{z}/{x}/{y}.png and local projected coordinates. Derive a fictional origin from the roster distance and a fixture direction. Indicate a direct simulated route, keep attribution visible and preserve controls on tile failure. No incident fields leave the page.
- Derive slot downtime from the first history time and the board clock or closure time. Display the estimate with explicit fictional per-slot assumptions beside telemetry. Round only for display. Keep safety content first on mobile and avoid per-second screen reader announcements.
- Illustrative simulator rates are 6 swaps per hour per affected slot at ₹100 each. At 14:32 IST, DL-002 slot 03 shows ₹20 for two minutes. Use fractional minutes for the calculation, whole seconds for the timer and two decimal places for rupees.

## Approved diagnosis and history extension · replaces the Nebius stub
- POST /api/nebius accepts code, voltage, current and temperature. Validate against the playbook and send JSON to the Studio chat completions API. Only render known hypothesis IDs in model order. GET reports configuration. Abort stale lookups. Fail back to local evidence.
- The Incidents tab separates current board actions from saved simulated records. POST /api/incidents upserts a revision by UUID, with station, slot, fault, state, first and latest simulator times. GET returns recent summaries and closed-only MTTR. Use a Neon HTTPS transaction and parameterized values. No initial fixture writes.
- Retain browser history on missing configuration or failed writes. Ignore stale revisions. No record can mutate the active board. Keep credentials and provider errors out of logs and responses. This is an unauthenticated simulator.

## Approved improvements 3–5 and 8–9
- Feed fixture transcripts through normal intake, skip occupied targets and focus the first new incident. When all non-telemetry gates pass, run the normal window if missing. Close records a fresh snapshot of the selected simulated slot in the same reducer operation. Never accept caller readings.
- Reuse the Field Service photo flow. Explicit POST /api/vision?mode=evidence|ocr sends bounded binary image data to Azure Vision. Return selected tags and a relevance hint or editable text. Cancel on navigation. Keep media, review results and phone numbers out of Neon.
- Add a separate operator form for escalations and safety alerts. POST /api/sms with {to,stationId,slot,fault,consent} creates a fixed simulated alert. POST with a signed receipt fetches delivery status only. Enforce one destination, origin checks and per-process send throttling. No automatic retries on ambiguous send outcomes. Retain earlier delivery receipts when a hazard interrupts another escalation.
- JSON errors omit provider data. Missing services keep local workflows usable. Simulate provider responses for QA.
