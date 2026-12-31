# Station Saathi — deck/demo pack (submitted, editable to 31 Jan 2027; no form edit without Pintu go)

Live: https://stationsaathi.xyz (200, verified 31 Dec 2026) · Repo: https://github.com/pintu544/station-saathi · Tests 98/98 (re-run 31 Dec 2026)
Honest label everywhere: stations, telemetry and dispatch are a simulator; no hardware is connected.

## Screenshots (fresh from live, 31 Dec 2026)
1. screenshots/final-2026-12-31/thumbnail-1200x630.png (thumbnail)
2. screenshots/final-2026-12-31/desktop.png (ops board, Lajpat Nagar critical, Hindi partner message, 3D station)
3. screenshots/final-2026-12-31/mobile.png

## Deck outline (8 slides)
1. Title — Station Saathi: a battery-swap station fault, taken safely to a verified fix. Thumbnail image.
2. Problem — a hot/smoking swap slot is a safety incident first and a maintenance ticket second; the partner at the station may only read Hindi.
3. Wedge — safety-first simulator: hazard isolates the slot, blocks remote work, warns the partner in Hindi (written + spoken), then guides diagnosis only when safe.
4. Live flow — Hindi report intake (type or speak, Sarvam Saaras) → preview → isolation → guided readings → dispatch → verified closure with before/after evidence.
5. How it works — Next.js ops board, 9 fictional Delhi stations × 8 slots, playbook allowlist (model can rank causes, never supply steps or decide transitions), Nebius-ranked hypotheses with local fallback, Azure Vision photo check/OCR (explicit action only), operator-triggered real Twilio SMS escalation.
6. Proof — live site, 98/98 tests, desktop+mobile screenshots, 3D station model with live fault overlay, Delhi map with dispatch routes.
7. Honest limits — simulator only; fictional stations/rates (lost-swap estimate is illustrative); demo intake rules unsuitable for real safety decisions.
8. Ask / next — pilot with a real operator's SOPs, WhatsApp partner channel, PDF incident report v2.

## Demo script (90 seconds, Pintu own voice)
0:00 "Station Saathi — a battery swap station fault, handled safely, in Hindi first."
0:10 Ops board: Lajpat Nagar slot 03 overheating, isolated, Hindi partner warning. Click चेतावनी सुनें.
0:30 हिंदी रिपोर्ट: type the Dwarka smoke line, show preview, submit — slot isolates, remote work blocked.
0:55 Karol Bagh guided check: two readings, voltage recovers, verifying; close with evidence.
1:15 Map + dispatch route; 3D station. "Simulator today, SOP-ready tomorrow. stationsaathi.xyz."

## Remaining gaps (need Pintu go / his assets)
- Deck file built from outline above + demo video (own voice)
- PDF incident report v2 and WhatsApp channel: product changes, only on his go
- Any form edit before 31 Jan: his go only
