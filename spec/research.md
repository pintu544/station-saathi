# Research — 30 December 2026

- [Battery Smart Station Partner on Google Play](https://play.google.com/store/apps/details?id=com.batterysmart.partner) lists swap records, station assets and support tickets. Keep asset and slot IDs alongside the issue, and put the Hindi partner message near the affected slot. No real records, thresholds or procedures are sourced here.
- [Next.js manual installation](https://nextjs.org/docs/app/getting-started/installation), [React useReducer](https://react.dev/reference/react/useReducer) and [Lucide React](https://lucide.dev/guide/react/getting-started) checked via official docs and Context7. Use app/layout.js, app/page.js, client reducer initialization and named icons.
- Modern Web Guidance search and retrieval for CSS layout, responsive design, color and accessibility. Use native controls, language metadata, explicit status text, visible focus and fluid grids.
- Hazard policy and Hindi warnings implement the supplied simulation brief. All values are invented fixtures, never equipment guidance.
- [Next.js Turbopack root](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack) and [output file tracing](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) verified against installed Next.js 16.5.3 docs. Keep resolution within the repository when another lockfile exists in the home directory.

## Slice 2 · 30 December 2026
- [MDN Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API) and [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) cover the prefixed constructor, language, results, cancellation and limited availability. Tell partners the browser may send audio to a recognition service. Keep text available.
- [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers) and [environment variables](https://nextjs.org/docs/app/guides/environment-variables) document dynamic GET and server-only variables. The stub only reports status. [React effects](https://react.dev/reference/react/useEffect) cover cleanup on unmount. Used official docs because the local Context7 connector lacks its dynamic_credentials helper.
- Modern Web Guidance forms, accessibility and color guides informed labels, alert regions, focus and text alongside severity colors. The Station Partner asset and ticket workflow above informs the pre-submit target check.

## Slice 3 · 30 December 2026
- Checked [Next.js GET handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [server variables](https://nextjs.org/docs/app/guides/environment-variables), [React effects](https://react.dev/reference/react/useEffect) and [reducer dispatch](https://react.dev/reference/react/useReducer) against official docs. The local Context7 helper still lacks dynamic_credentials. Mirror the Sarvam status contract, abort abandoned status reads and keep playbook decisions local. No Nebius API call is in scope.
- Modern Web Guidance accessibility guide informed keyboard controls, Hindi language markup and updates after a check. Keep the affected asset with the ticket and recheck history, following the Station Partner workflow above. All diagnostic rules apply to fixture readings alone.

## Slice 4 · 30 December 2026
- [Dynamics 365 Field Service mobile](https://learn.microsoft.com/en-us/dynamics365/field-service/mobile/get-work-done-mobile-app) groups tasks, parts and photo notes under a work order. [Inspections](https://learn.microsoft.com/en-ca/dynamics365/field-service/inspections) require mandatory answers before completion. Keep one station and slot visible through assignment, checklist and proof.
- [MDN local files](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications) and [image decoding](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/decode) inform file selection, rejection of unreadable photos and temporary preview URLs. Modern Web Guidance covers native form controls, named groups and accessible errors.
- [React reducer](https://react.dev/reference/react/useReducer) and [effect cleanup](https://react.dev/reference/react/useEffect) checked directly. Context7 failed to import dynamic_credentials. Keep file handling outside pure simulation logic. All roster matches, distances, parts and verification timing are fictional demo choices.

### Baseline checks before Slice 4
- On 30 December 2026, 49 tests and the production build passed. In local Chromium, Nehru Place slot 05 allowed two generic stage clicks to reach Verifying after escalation. Cover both jumps in reducer and browser tests. See [simulator](../lib/simulator.js) and [stage controls](../app/page.js).
- At 360×790, failed verification at Karol Bagh slot 02 led through Safety to an escalation with no active error code. Preserve the original E-201 diagnosis in history for dispatch matching on retry. Never treat the current healthy reading as proof of a successful swap or confirmation. See [playbook regression tests](../test/playbooks.test.js).

## Sarvam voice integration · 30 December 2026
- The Context7 CLI failed to load dynamic_credentials. Checked the official [authentication](https://docs.sarvam.ai/api-reference/authentication), [Saaras REST](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) and [Bulbul REST](https://docs.sarvam.ai/api-reference/text-to-speech/convert) references directly. Use https://api.sarvam.ai and the api-subscription-key header server-side.
- Saaras v4 accepts a multipart file including WebM, MP4, Ogg and WAV. REST accepts up to 30 seconds. Use Hindi transcribe mode and read transcript. A 25-second recording limit leaves headroom.
- Bulbul v3 supports shubh and language_code hi-IN. The REST response contains base64 in audios, with WAV output by default. Pick this documented pairing to avoid mixing v3 names with v4-flash persona IDs.
- [MediaRecorder.stop](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/stop), [play](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/play) and [speech start](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance/start_event) inform final chunk collection and confirmed playback status. [Next.js handlers](https://nextjs.org/docs/app/api-reference/file-conventions/route) support Web Request bodies. Modern Web Guidance searches surfaced accessibility and JS guidance.
- Rechecked [Station Partner](https://play.google.com/store/apps/details?id=com.batterysmart.partner). Keep the ticket draft editable and put playback beside the affected asset’s warning. Preserve the simulator’s existing approved Hindi wording.

### Local baseline before the Sarvam extension
- On 30 December 2026, Node 24.22.1 passed 61 tests and Next.js 16.5.3 built the existing app. No SARVAM_API_KEY was present in the local process. Production configuration was not accessed.
- Chromium at 1366×820 and 360×820 showed the missing-key label, browser fallback and the immediate Hindi warning for a typed smoke report on Dwarka slot three. No horizontal overflow at either width. This baseline covers the old stub only.

## Operations improvements 1 and 6 · 30 December 2026
- [Field Service schedule board](https://learn.microsoft.com/en-gb/dynamics365/field-service/schedule-board-filtering) connects filters, resource pins and a selected route. Share the board’s filters, station selection and approved assignment. The [Station Partner app](https://play.google.com/store/apps/details?id=com.batterysmart.partner) groups swaps and assets, so keep the estimate with the affected slot.
- [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/) and [tile coordinates](https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames) specify HTTPS z/x/y tiles, visible attribution, browser referrer and normal caching. Request only visible tiles. Use local Web Mercator projection for fictional positions. No geocoding or routing provider.
- Modern Web Guidance on responsive layout, HTML and accessibility informed named buttons, text equivalents and keyboard focus. Checked [React state](https://react.dev/reference/react/useState) directly because Context7 could not import dynamic_credentials. The simulator contains no real price, throughput or GPS data.

## Diagnosis and history · 30 December 2026
- The local Context7 helper could not import dynamic_credentials. Checked [Nebius quickstart](https://docs.tokenfactory.nebius.com/quickstart), [structured output](https://docs.tokenfactory.nebius.com/ai-models-inference/json) and the [public catalog](https://tokenfactory.nebius.com/api/public/models_info). Qwen/Qwen3-30B-A3B-Instruct-2507 is active with JSON support. Use the requested Studio host, which responded to an unauthenticated model-list request with an authentication error. Current documentation uses Token Factory branding.
- Checked Neon's [HTTP driver implementation](https://github.com/neondatabase/serverless/blob/main/src/http/index.ts) and [endpoint configuration](https://github.com/neondatabase/serverless/blob/main/CONFIG.md). Use HTTPS /sql, parameter arrays and a batch transaction with raw text array results. Keep the connection string server-side.
- Follow the previously researched Field Service asset and ticket layout. Modern Web Guidance covers accessible live status, scoped headers and responsive tables.
- Checked [PostgreSQL INSERT](https://www.postgresql.org/docs/current/sql-insert.html) and [PGlite](https://pglite.dev/docs/api) on 30 December 2026. Exercise actual DDL and conditional upserts offline with an existing cached PGlite installation.

## Escalation and image intake · 30 December 2026
- [Twilio Messages](https://www.twilio.com/docs/messaging/api/message-resource) and [IncomingPhoneNumbers](https://www.twilio.com/docs/phone-numbers/api/incomingphonenumber-resource). Account credentials authenticate the call. Use From or MessagingServiceSid, one E.164 To, a fixed Body and subsequent message fetch for status. A queued submission does not confirm delivery.
- [Azure Image Analysis 4.0](https://learn.microsoft.com/en-us/azure/ai-services/computer-vision/how-to/call-analyze-image-40). Use the 2024-02-01 binary API with tags or read. Generic model labels only assist manual review.
- Context7 could not import dynamic_credentials. Checked vendor docs directly. Modern Web Guidance forms, validation and accessibility searches informed explicit submit actions, named inputs and status announcements. Keep the existing Field Service job and evidence layout documented above.

### Console refinement · 30 December 2026

- Revisited [Station Partner](https://play.google.com/store/apps/details?id=com.batterysmart.partner) and the existing Field Service research. Show the locality, station ID and affected slot together, and keep partner warnings next to the asset.
- Checked the [Lucide React guide](https://lucide.dev/guide/react/getting-started), installed Lucide implementation and [Next.js viewport metadata](https://nextjs.org/docs/app/api-reference/functions/generate-viewport). Use named icons and set the browser theme color to the console background.
- [MDN speech recognition start event](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/start_event) distinguishes starting the microphone from listening. Wait for this event before showing capture feedback, and ignore it after cancellation.
- Modern Web Guidance informed responsive grids, native keyboard controls, focus, accessible icon labels and reduced-motion treatment.
