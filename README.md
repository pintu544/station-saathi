# Station Saathi

Station Saathi is a Next.js App Router simulator for battery swap station incidents. The stations, telemetry and dispatch are fictional. Optional server integrations include incident history, voice, image analysis, diagnosis and operator-triggered real SMS.

## Run locally

Use Node.js 24 and npm. Dependencies are locked in package-lock.json.

```sh
export NODE_OPTIONS=--max-old-space-size=1024
npm ci
npm test
npm run build
npm start
```

Open [localhost on port 3000](http://localhost:3000). For development use `npm run dev` with the production server stopped.

## Inspect a station and dispatch route

Choose **Map** on the ops board. The numbered pins and locality list share the health filters. Select **06** for Nehru Place, start the Hindi guide, take two readings and approve an eligible technician. **View technician route** on the job card opens the assigned slot’s direct line. **Show station pins** returns to the wider view. A safety interruption, failed verification or closure removes the assignment from the map.

Locations are fictional. Each origin uses the simulated roster distance and a fixed direction, with no GPS or road routing. Opening the map requests visible tiles directly from [OpenStreetMap](https://www.openstreetmap.org/copyright) without an API key. Selection and dispatch remain available when tiles fail. Use `node review/station-map.cjs` with Playwright against port 3000, or `MAP_OFFLINE=1 node review/station-map.cjs` to exercise blocked tiles at both sizes.

## Read the lost-swap estimate

The selected incident’s telemetry shows estimated lost revenue in rupees. The simulator uses `downtime minutes ÷ 60 × swaps per hour × rupees per swap`. The illustrative per-slot rates in [fixtures/stations.js](fixtures/stations.js) are 6 swaps per hour and ₹100 per swap. For example, Lajpat Nagar slot 03 starts at two minutes down, or ₹20.00.

The counter uses elapsed simulator time from the original report. Safety interruptions, retry and verification keep it running. Verified closure freezes the estimate. A replacement incident starts from zero and reset restores the initial incidents. Slots without an incident have no estimate. These are fictional rates and no transactions are recorded.

## Try Hindi intake

1. Open **हिंदी रिपोर्ट**. Type `द्वारका स्लॉट तीन से धुआँ आ रहा है` or use **ब्राउज़र से बोलें** in a supported browser. The editable transcript is parsed locally. Browser speech may send audio to an online recognition service.
2. Check the Hindi warning and the preview for Dwarka, DL-003, slot 03. Submit with **रिपोर्ट दर्ज करें**. The simulated slot is isolated and remote work is blocked. The timeline retains the report until reset or reload.
3. Try `DL-003 slot 4 no smoke, low voltage` for a routine incident. A subsequent report of smoke at that slot interrupts diagnosis.

Rules cover the nine fixture stations, slots 1–8 and five fault types. Use a station ID or locality, an explicit slot number and recognizable symptoms. The preview lists all matches. The first eligible hazard takes priority for simulated telemetry, followed by low voltage and no current. Unsupported or ambiguous reports need editing. These demo rules are unsuitable for real safety decisions.

To enable Sarvam locally, set the optional server variable `SARVAM_API_KEY` and restart Next.js. Use localhost or HTTPS for microphone access. `GET /api/sarvam` reports only whether a key is configured.

Select **हिंदी में रिकॉर्ड करें**. **रोकें और भेजें** sends one clip to Saaras v4 through `POST /api/sarvam/stt`. At 25 seconds recording stops and waits for you to send or discard it. **रद्द करें** discards an unsent clip or cancels a pending request. Sarvam may already have received a sent clip. Check the appended text and edit it before submitting the report. Text and supported browser dictation remain available without Sarvam. The app keeps audio in memory only, caps clips at 4 MB and limits provider requests to 15 seconds.

## Hear the Hindi warning

Select **चेतावनी सुनें** below a hazard in the report or on an isolated slot. **आवाज़ रोकें** cancels loading or stops playback. If the service or player fails, select **ब्राउज़र से सुनें** where available. Hindi speech depends on browser and device support. The written warning stays visible.

`POST /api/sarvam/tts` accepts only the intake warning identifier or an isolation identifier with a slot and hazard. The server builds the approved Hindi message and requests a Bulbul v3 WAV. Report text never goes to this route. Playback and microphone input are mutually exclusive.

With Playwright and Chromium already available to Node, run `node review/voice.cjs` and `node review/warnings.cjs` against the local production server on port 3000 with the key unset. These use synthetic input and controlled provider responses. The default `npm test` suite uses Node alone.

## Try a guided remote check

1. Select **Karol Bagh**, slot 02. Compare the initial E-201 diagnosis with live voltage. Select **जाँच शुरू करें**, then **रीडिंग लें** for each of the two checks. The simulated voltage rises from 39.2 V to 46.5 V and then 52.0 V. The code clears and the incident enters **Verifying**. The warning stays open pending evidence.
2. Select **Nehru Place**, slot 05. Follow the guide again. Both readings show 0 A and E-202, so the incident enters **Escalated**. **टीम को भेजें** stops either guide early and escalates. Each completed check leaves its own sample in the timeline.
3. Inject **Low voltage** at Dwarka and start the guide. Inject **Smoke** during the guide. The slot is isolated, the guide disappears and the Hindi warning replaces it. Heat and swelling also block remote work. Only a fresh simulation clears a safety hold.
4. Pass the simulated test swap, add a recovery photo and confirm partner agreement. On-site jobs collect separate before and after photos. The three-reading window runs automatically once the other checks pass, or run it early. **Close incident** takes another snapshot of the simulated slot for the closure report. A failed check reopens the incident.
5. Switch slots or open **Incidents** to revisit a report. **Reset** or reload to restore the fixtures. Saved summaries remain in incident history.

The allowlist in `lib/playbooks.js` contains only requests for simulated readings. Confidence describes how well the sample matches a fixture rule. High requires agreement between the error code, affected signal and companion readings. Unmatched samples have low confidence and no guide. These rules and ranges have no equipment or operational use.

Set `NEBIUS_API_KEY` in the server environment and restart Next.js to enable ranked hypotheses. `GET /api/nebius` reports configuration only. Opening an eligible guide sends the original simulator error code, temperature, voltage and current through `POST /api/nebius` to `https://api.studio.nebius.com/v1/chat/completions`. Qwen/Qwen3-30B-A3B-Instruct-2507 ranks three predefined causes. Only validated IDs reach the UI. The model cannot supply steps or decide transitions. Missing credentials, malformed replies, timeouts and outages keep the local playbook visible with a fallback label.

## Optional Azure Vision
Set server-only `AZURE_VISION_API_KEY` and `AZURE_VISION_ENDPOINT` (the resource HTTPS origin) and restart the server. The two modes of `POST /api/vision` accept a JPEG, PNG or WebP up to 4 MB. Only an explicit Azure action forwards the file, including any embedded metadata. Use non-sensitive demo images. Neither mode stores media in incident history.

- **Check with Azure Vision** sends one before, after or recovery photo for tags. A possible equipment match means an equipment-related tag scored at least 0.6. Unclear results need manual review. Tags cannot confirm a repair or satisfy telemetry, swap or partner checks. Local evidence still works without Azure.
- Under **हिंदी रिपोर्ट**, choose a report image and select **फ़ोटो भेजें और पढ़ें**. OCR appends text to the current draft. Check the text, station, slot and safety preview before submitting. Cancel stops waiting for the result. An upload may already have reached Azure. Empty results and text over 4,000 characters leave the draft untouched.

## Fixture contract

`fixtures/stations.js` defines nine fictional station records keyed by stable IDs, eight simulated slots per record and three starting incidents. The clock starts at 14:32 IST on 30 December 2026. Temperature traces show relative changes within each slot's synthetic sample history. Readings change on injection and after each guided check. All values, error codes and incident events are for demonstration only.

**Seed messy faults** parses five mixed Hindi and English demo reports through the regular intake rules. It skips all slots with an incident, including closed slots, and opens the first addition. Reset clears the board back to the three starting incidents.

See [the slice checklist](spec/TASKS.md) and [the design](spec/DESIGN.md) for the current scope.

## Twilio SMS escalation

Open an isolated slot or escalate a fault from the Hindi guide. **Twilio SMS escalation** appears in station details. Enter one international number starting with `+`, confirm permission and select **Send real SMS**. The recipient starts blank. Neither fault injection nor dispatch sends anything. The fixed message identifies the simulated station, slot and fault. Sending a real message may incur charges.

Set `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` on the server. For the sender, set `TWILIO_MESSAGING_SERVICE_SID` (takes precedence) or `TWILIO_FROM_NUMBER`. If both are unset, the route requires a complete, single page of account numbers with exactly one SMS-capable sender. It never looks up a recipient. Restart Next.js after changes.

`POST /api/sms` accepts one recipient and validated fixture identifiers. **Refresh delivery status** uses only a signed receipt for the original message. Queued and sent remain unconfirmed until Twilio reports delivery. If the send result is unknown, check the Twilio console before sending again. The board retains the status and last four digits in memory while the incident remains available. Reset and reload clear that view.

The simulator has no user accounts. Run credentialed integrations only in an access-controlled environment. Same-origin checks and per-process limits of five attempts per minute and one per recipient per minute are local safeguards. They do not provide authentication or a shared quota across instances.

Run `node review/improvements.cjs` with Playwright available against a local production server on port 3000 with provider credentials unset. Browser tests intercept SMS, simulate Azure responses and exercise the missing-configuration path. Node route tests replace the upstream transport. Neither test suite sends real SMS.
