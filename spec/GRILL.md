# GRILL — Station Saathi
Pintu’s decisions, 30 December 2026.

1. **Which problem?** PS3 Station Back in Service. The brief records 7/7 AI and mean 88.7/110.
2. **For whom?** Hindi-first station partners, ops managers and technicians.
3. **What proves the loop?** Report, safety gate, diagnosis, remote fix, dispatch, verified recovery and report. Slice 1 demonstrates injected faults, telemetry and timeline.
4. **Which hazards block work?** Heat, smoke and swelling isolate the slot and alert ops through rules. No model discretion or invented electrical steps.
5. **What counts as recovery?** Healthy telemetry window, test swap, photo evidence and partner voice confirmation. Failed verification reopens the incident.
6. **What is simulated?** Station data and faults, explicitly labelled. Slice 4 proposes a fictional roster, local image previews, three healthy samples across two simulated minutes, a simulated swap and a human recording partner voice confirmation. No provider integration.
7. **Which stack?** Next.js App Router with JavaScript, in memory for now. Later Neon Postgres, Sarvam Saaras/Bulbul, LLM via Doppler and personal Vercel.
8. **Which deadlines?** Spaces by 31 January 2027 on Pintu’s go, elimination 6–7 February, Gurugram final 20–21 February.
9. **How does Slice 2 accept a report?** Editable Hindi browser speech or Hindi and English text. Rules extract the target, symptoms and hazard. Warn in Hindi even before the report is complete.
10. **What can Sarvam do here?** A server-only status stub checks configuration. Browser voice and text are labelled fallbacks. No provider call or stored audio.

## Sarvam extension · approved replacement for decisions 9–10
1. **Proof?** Record a Hindi fault, check its editable transcript, then hear the warning. Distinguish live provider evidence from controlled tests.
2. **Stack?** Next.js handlers, native browser media APIs and existing form. No new dependency.
3. **Storage?** Discard audio after use. Only the current in-memory report keeps text.
4. **Infrastructure?** Local Next.js on port 3000. Server environment only. No deployment or production secret export.
5. **Recording?** Explain upload before capture. Stop sends one clip of up to 25 seconds. Cancel discards it.
6. **Data integrity?** Append to the draft, keep edits, ignore stale responses and require explicit report submission.
7. **Failure?** Show actionable Hindi errors. Keep text and clearly labelled browser alternatives.
8. **Warnings?** Play on request from the intake hazard and isolated-slot message, with a stop control. Keep text visible.
9. **Provider choices?** Saaras v4 transcription and Bulbul v3 with shubh in hi-IN. Limit synthesis to existing warnings.
10. **Exclusions?** No voice verification, hazard rule changes, audio storage or automated incident submission.

## Approved operations improvements 1 and 6
1. **Proof?** Select Delhi pins, approve an alternate technician, inspect the route and watch the selected slot’s revenue estimate change through verification.
2. **Stack?** Use the existing Next.js board with static OpenStreetMap tiles and native buttons.
3. **Data?** Add deterministic fictional locations and demo rates in fixtures. Preserve the roster, incident machine and simulation clock.
4. **Infrastructure?** No key, installs, migration or deployment. Load tiles directly only in map view.
5. **Route?** Show a simulated direct line for the selected assigned job through verification. No route for unapproved drafts, hazards or closed jobs.
6. **Downtime?** Count from first report until verified closure, including failed checks and safety holds. A new fault after closure starts fresh.
7. **Failures?** Retain pins and text selection when tiles fail. Reset restores grid, fixture incidents and clock.
8. **Exclusions?** No GPS, road navigation, payments, actual revenue claims, repeat-fault metrics or other integrations.

## Approved diagnosis and history extension
1. **Proof?** Ranked causes on E-201 and E-202, then a verified recovery in history with MTTR.
2. **Stack?** Next.js handlers, native fetch, existing guide and Incidents tab.
3. **Data?** Create incidents if missing. Store summary revisions only for changed incidents. Leave initial fixtures alone.
4. **Infrastructure?** Server-only NEBIUS_API_KEY and NEON_DB_URL. No deployment or new dependencies.
5. **Diagnosis?** Qwen3 ranks three known simulator hypotheses from four telemetry fields.
6. **Boundary?** Never use model text as instructions or let it affect controls. Skip hazards.
7. **Failure?** Label local playbook, browser or memory fallback, including provider failures.
8. **Measurement?** First report to verified closure in simulator time, excluding open incidents.
9. **Reset?** Restore the board while retaining saved history. New incidents have new IDs.
10. **Exclusions?** No audio, photos, free text, board restoration or real station decisions in the archive.

## Approved improvements 3–5 and 8–9 · 30 December 2026
1. Proof? Seed a mixed board, verify a recovery, check a photo, import a report and inspect an escalation status.
2. Fixture? Mixed Hindi and English reports with stable station and slot targets, using the existing reference clock.
3. Collision? Skip any occupied slot including closed records. Reset restores the initial three.
4. Closure? Run a missing window once other checks pass, then capture the latest reading on Close. Keep manual early checks.
5. Evidence? Optional explicit Azure upload for each checked photo. Operators still assess relevance.
6. OCR? Append recognized text to the current editable draft. Never submit it automatically.
7. Recipient? One operator-entered international number on an explicit send. No roster or environment destination.
8. Sender? Configured Twilio number or service, otherwise only an unambiguous SMS sender.
9. Scope? Server credentials, local simulator, no deployment, no real test messages, no media or recipient storage in history.
