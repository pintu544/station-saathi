---
name: Station Saathi
description: A dark operations console for simulated battery swap incidents.
colors:
  green: "#48e5a0"
  amber: "#ffbb52"
  red: "#ff747c"
  bg: "#0c1119"
  panel: "#151d28"
  subtle: "#1d2836"
  line: "#2a3544"
  text: "#f2f6fa"
  muted: "#a3b1c3"
  controlLine: "#61758c"
  filterSelected: "#293748"
typography:
  headline:
    fontFamily: "'Manrope Variable', 'Noto Sans Devanagari Variable', sans-serif"
    fontSize: "clamp(1.5rem, 1rem + 1vw, 1.95rem)"
    fontWeight: 750
    lineHeight: 1.25
    letterSpacing: "-.03em"
  title:
    fontFamily: "'Manrope Variable', 'Noto Sans Devanagari Variable', sans-serif"
    fontSize: "1.18rem"
    fontWeight: 760
    letterSpacing: "-.024em"
  body:
    fontFamily: "'Manrope Variable', 'Noto Sans Devanagari Variable', sans-serif"
    fontSize: ".9375rem"
    fontWeight: 500
  label:
    fontFamily: "'Manrope Variable', 'Noto Sans Devanagari Variable', sans-serif"
    fontSize: ".78rem"
    fontWeight: 650
    letterSpacing: ".045em"
  partner:
    fontFamily: "'Noto Sans Devanagari Variable', sans-serif"
    fontSize: "1.06rem"
    fontWeight: 520
    lineHeight: 1.6
rounded:
  control: "8px"
  fault: "9px"
  message: "12px"
  panel: "14px"
spacing:
  icon: "9px"
  grid: "14px"
  section: "22px"
  wide: "26px"
components:
  nav-active:
    textColor: "{colors.green}"
  filter-active:
    backgroundColor: "{colors.filterSelected}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  station:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "17px 18px 13px"
  slot-picker:
    backgroundColor: "{colors.subtle}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "7px 11px"
  fault:
    textColor: "{colors.text}"
    rounded: "{rounded.fault}"
    padding: "11px 4px"
  advance:
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
  confirm:
    backgroundColor: "{colors.green}"
    textColor: "{colors.bg}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
  partner:
    textColor: "{colors.text}"
    typography: "{typography.partner}"
    rounded: "{rounded.message}"
    padding: "15px 16px"
---

# Station Saathi design system

## Overview

**Creative North Star** — “Station operations console”

Operators scan white locality names on dark slate, then follow a station’s health signal from its temperature trace to the latest event. The selected station stays easy to find even when its health changes.

- Tabular readings with adjacent units
- Named health states with matching dots
- Hindi partner messages in Devanagari

## Colors

Mint green marks the current view, selected station and healthy readings. Amber means Warning and red means Critical. Muted blue-grey carries identifiers, times and secondary labels.

**The Selection Rule.** Keep the selected border mint even when the health label and trace turn amber or red.

## Typography

Use Manrope for English and tabular numbers for comparable values. Give station names more weight than identifiers. Set Hindi messages in Noto Sans Devanagari with room above and below each line. Above 1200px, increase message text to 1.16rem.

## Layout

Center the workspace at 93% width, capped at 1440px. The station grid and details use a 2∶1 split with at least 360px for details. At 960px and below, stack them and focus station details on selection. Show the station, slot and isolation warning before telemetry. At 730px use two columns. At 560px switch to compact rows with locality and ID on the left, trace in the middle and temperature and health on the right. Telemetry wraps to two columns when its container is 255px wide or narrower.

## Elevation & Depth

Use flat slate panels, thin dividers and tinted selection fills. The reset dialog dims the board with a dark backdrop. No shadows.

## Shapes

Round panels more generously than controls. Keep status dots and timeline nodes circular. Use Lucide line icons beside labels.

## Components

- **Navigation and filters** use an underline for the current view and a filled surface for the pressed filter.
- **Station buttons** pair locality and priority slot with a reading and its trace. Show fault names where space permits. A white focus outline stays visible around the mint selection border.
- **Slot controls** share the same selection between the eight radio buttons in details and the native select in the injector. Label every fault button. Disabled actions mute the icon and label together.
- **Remote checks** keep live telemetry above the original diagnosis and a Hindi guide. Use a mint button to request a reading, an outlined button to escalate and a timeline entry for every sample. A hazard replaces the guide with the priority warning.
- **Incident details** show the last three events by default. Tint the latest node and the Hindi message with the selected slot’s health color.

## Hindi reporting and motion

Keep the primary mic and its Hindi label together. Use a 112px disc on desktop and 104px at phone widths. Place the editable report above the optional photo upload. Show the provider disclosure near each speech control. Keep typing available when there is no voice service.

Keep telemetry and keyboard navigation still. Give deliberate presses 160ms of transform feedback. During capture, pulse only the outer ring three times. Leave the red state and Hindi recording status visible until capture ends. With reduced motion, keep state changes and remove movement.

## Do's and Don'ts

- Do show the station ID and slot number together in details.
- Do keep simulator and demo labels visible.
- Don't rely on color alone to communicate health.
- Don't use emoji for status or actions.
