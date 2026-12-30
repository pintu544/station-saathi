# SPEC — Station Saathi

## Problem
When a battery swap slot fails, the partner needs a clear warning and ops needs to see the fault and its progress. Recovery must be verified.

## Users
- Partners read Hindi messages and submit reports.
- Ops manages incidents across stations.
- Technicians receive approved jobs in Slice 4.

## Functional requirements
1. The system SHALL label simulated data, expose station and slot selection, and inject reproducible faults.
2. The system SHALL show station health in green, amber and red with text, temperature, voltage, current, error code and an incident timeline.
3. The system SHALL isolate a simulated slot and alert ops in English and the partner in Hindi on heat, smoke or swelling. These events block remote work.
4. The system SHALL enforce the approved incident sequence, reopen failed checks and require all four verification signals for closure.
5. The system SHALL preview station, slot, symptoms and safety from Hindi or English text and editable Hindi browser speech. Show a Hindi hazard warning before submission. Validate a single target and recognized symptom before changing the simulator.
6. The system SHALL label browser or text fallback when Sarvam is unavailable and keep its optional key on the server.
7. The system SHALL show a telemetry hypothesis, confidence and readings, offer only fixed Hindi simulator steps, record a recheck after each step and escalate unresolved faults. Hazards block all remote actions. Recovery requires verification.
8. The system SHALL label local playbook fallback and keep the optional Nebius key server-side. Model responses cannot provide steps.
9. The system SHALL label a simulated roster, recommend the nearest available technician with matching skill and part, allow eligible alternatives and require one human approval of the draft before assignment.
   - The job card SHALL require the checklist and local before and after photos before verification. Remote recovery SHALL require one recovery photo.
   - Both paths SHALL require three healthy readings across two simulated minutes, a passing test swap, photo evidence and explicit partner confirmation. Show the closure report with station, slot, fault, resolution, times and evidence. Failed verification SHALL reopen with fresh checks required.
10. Later ops metrics SHALL show lost-swap estimates and repeat faults.

## Non-functional requirements
Demonstrate multiple stations in one browser session, with zero external station calls, required credentials or persistent writes. Keep controls usable at 360px and desktop widths.

## Out of scope
Hardware control, payments, driver app, real dispatch, audio capture for verification and vision analysis. Slice 1 excludes live integrations, database and field workflows.

## Demo evidence
PS3 station recovery maps to 1–9 through Slice 4 and 10 later. No external judging rubric supplied.

## Approved Sarvam extension · replaces the stub portion of 5–6
Partners need Hindi voice intake and audible warnings even when browser dictation is unavailable.
11. The system SHALL explain where recordings go, allow stop-and-send or cancel, and add only a successful nonempty transcript to the editable report. Preserve existing text, preview and manual submission.
12. The system SHALL keep the hazard warning visible immediately and offer Hindi play and stop controls there and on isolated-slot messages. Identify the playback source and label browser fallback.
13. The system SHALL identify microphone, service, empty result and playback failures, retain typed input and provide a recovery action. Configuration alone cannot imply success.
14. The system SHALL keep credentials server-only and avoid persisting or logging audio or transcripts. Limit capture to 25 seconds, uploads to 4 MB and upstream waits to 15 seconds. Verify at 360px and desktop.
Scope excludes deployment, changes to safety rules and partner verification. PS3 report and safety demo maps to 11–14.

## Approved operations improvements 1 and 6
15. The system SHALL show nine selectable simulated stations on a credited OpenStreetMap view with the board’s health filters and details. Show the selected job’s technician and simulated route after approval. Keep selection usable without tiles at desktop and 360px.
16. The system SHALL show the selected incident’s estimated lost-swap revenue in rupees, downtime and assumed rates. Multiply elapsed minutes divided by 60 by swaps per hour and price per swap. Advance with simulator time, freeze on closure and reset with the simulator. Repeat-fault reporting remains deferred.

## Approved diagnosis and history extension · supersedes the stub and optional storage limits
17. The system SHALL use Nebius to rank possible causes for eligible telemetry, identify the source and retain fixed local actions. Absent credentials, invalid output or service failure SHALL show a labelled playbook fallback.
18. The system SHALL save changed simulated incident summaries in Neon, list history and show mean time to repair for closed incidents. Label local fallback when unavailable. Never persist partner free text or media.
19. The system SHALL keep credentials server-side, bound upstream waits to 15 seconds or less, avoid raw errors and work at 360px and desktop widths. PS3 evidence covers diagnosis and verified recovery. No production access control or live station integration.

## Approved improvements 3–5 and 8–9 · supersedes vision exclusion
Operators need repeatable faults and evidence for escalation and closure. Partners need editable image intake.
20. The system SHALL load mixed reports in one action without duplicating incidents or replacing existing work.
21. The system SHALL automatically check telemetry before closure, show readings and reopen on failure. All four gates remain required.
22. The system SHALL label optional Azure photo checks and uncertainty and preserve local evidence on service failure.
23. The system SHALL append Azure OCR results to editable intake, preserving drafts and requiring manual submission.
24. The system SHALL offer clearly labelled real Twilio SMS on escalation, addressed only to one explicitly entered number, and distinguish pending, failed and confirmed delivery.
25. The system SHALL keep secrets on the server, cap image uploads at 4 MB and provider requests at 15 seconds, with tested fallback on desktop and 360px. Excludes live sends during testing, production access control and deployment.
