---
name: Biboost
description: Il programma Ambassador per le PMI. Chi ti ama ti fa crescere.
colors:
  navy: "#13254a"
  navy-tile: "#172b55"
  snow: "#f5f7fb"
  paper: "#fbfcfe"
  white: "#ffffff"
  screen-tint: "#eef2f8"
  fruit: "#f25c4f"
  fruit-ink: "#c23a2f"
  fruit-shade: "#ea4f42"
  ink-2: "#44547a"
  ink-3: "#b8c4de"
  app-peach: "#d8463a"
  app-frost: "#24407a"
  app-ink-dim: "#3b4b6b"
  app-ink-mute: "#5c6a86"
  ok: "#2f8a5b"
  bad: "#c2453a"
typography:
  display:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: "min(calc(92vw / (var(--n) * 0.64)), 26vw)"
    fontWeight: 800
    lineHeight: 0.86
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: "clamp(46px, 6.1vw, 96px)"
    fontWeight: 800
    lineHeight: 0.93
    letterSpacing: "-0.038em"
  title:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: "clamp(32px, 4.4vw, 64px)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  step:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: "clamp(28px, 2.7vw, 42px)"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.6
  body-app:
    fontFamily: "Outfit, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 300
    lineHeight: 1.55
  label:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "0.1em"
  outline-figure:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(48px, 6vw, 84px)"
    fontWeight: 500
    lineHeight: 0.9
  hand:
    fontFamily: "Caveat, cursive"
    fontSize: "clamp(34px, 4.6vw, 72px)"
    fontWeight: 600
    lineHeight: 1.1
rounded:
  tile: "10px"
  tile-sm: "8px"
  field: "12px"
  inset: "14px"
  bubble: "16px"
  card: "22px"
  panel: "24px"
  pill: "99px"
spacing:
  pad: "clamp(20px, 5vw, 72px)"
  block: "clamp(96px, 14vh, 160px)"
  gutter-app: "clamp(16px, 4vw, 56px)"
  tile-gap: "4px"
  wrap-max: "1440px"
components:
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.snow}"
    rounded: "{rounded.pill}"
    padding: "0 30px"
    height: "60px"
  button-primary-hover:
    backgroundColor: "{colors.snow}"
    textColor: "{colors.navy}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.navy}"
    rounded: "{rounded.pill}"
    padding: "0 30px"
    height: "60px"
  button-outline-hover:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.snow}"
  pill:
    backgroundColor: "transparent"
    textColor: "{colors.navy}"
    rounded: "{rounded.pill}"
    padding: "14px 24px"
  pill-hover:
    backgroundColor: "{colors.fruit}"
    textColor: "{colors.navy}"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.navy}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  tab-on:
    backgroundColor: "{colors.fruit}"
    textColor: "{colors.navy}"
    rounded: "{rounded.pill}"
    padding: "14px 22px"
  receipt:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.navy}"
    padding: "30px 30px 44px"
    width: "440px"
  app-screen:
    backgroundColor: "{colors.white}"
    textColor: "{colors.navy}"
    rounded: "{rounded.card}"
    padding: "22px"
  plan-card:
    backgroundColor: "{colors.white}"
    textColor: "{colors.navy}"
    rounded: "{rounded.card}"
    padding: "clamp(24px, 2.6vw, 36px)"
  plan-card-featured:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.snow}"
    rounded: "{rounded.card}"
  input-app:
    backgroundColor: "{colors.white}"
    textColor: "{colors.navy}"
    rounded: "{rounded.field}"
    padding: "10px 14px"
    height: "44px"
---

# Design System: Biboost

## Overview

**Creative North Star: "The Printed Bill"**

Biboost speaks like a shop counter, not a SaaS dashboard. The page is a stack of full-bleed flat colour blocks (navy, grapefruit, snow) laid one after the other like sheets of coloured paper, covered by a moving print grain. On those sheets sit printed objects: a thermal receipt with a torn zigzag edge that itemises the month, white app screens drawn in HTML, plan cards. Type does the shouting: Outfit at 800 weight, set huge and tight, with the wordmark BIBOOST printed at full viewport width as a recurring backdrop. Barlow Condensed in uppercase supplies the till-roll labels; Caveat adds the hand of the shopkeeper (the slogan, the "-80%" stamp, small margin notes).

The home opens on the navy flipping-tile intro: a 8x6 grid (4x8 on phones) of navy tiles that turn over to grapefruit under the cursor and reveal the BIBOOST mark, with the handwritten slogan written on underneath. The second sheet is grapefruit, carrying the promise and the receipt; from there the colours alternate block by block, and the fixed header takes the colour of the block beneath it. Density is generous: one idea per block, block padding near a sixth of the viewport.

Inner product pages (dashboard, auth, demo) share the palette and fonts at quieter volume: snow background, Outfit 300 body, thin-bordered pill buttons and 12px-radius fields from the global stylesheet.

**Key Characteristics:**
- Flat full-bleed colour blocks in three brand colours; no gradients as surfaces.
- Giant Outfit 800 type, negative tracking, and the full-width BIBOOST wordmark as backdrop.
- Printed-paper materials: thermal receipt, dashed and dotted rules, grain overlay, tabular figures.
- Barlow Condensed uppercase for labels and outlined numerals; Caveat only as handwriting.
- Pills everywhere: every button, tab, chip and tag is fully rounded.
- One soft exit curve for all motion; content prints, writes and flips rather than bouncing.

## Colors

Three confirmed brand colours used as whole surfaces, plus a darker grapefruit for text and a small set of navy-tinted greys.

### Primary
- **Ledger Navy** (navy): the dominant ink. Text on snow and grapefruit, the intro and footer blocks, the featured plan, solid buttons, chat bars and wallets inside app screens.
- **Tile Navy** (navy-tile): the face of the intro tiles and the static boot shell, one step lighter than navy so the grid reads on the navy block.

### Secondary
- **Grapefruit** (fruit): a full block colour (receipt section, manifesto, demo, full-screen menu) and the active accent on navy and snow: selected tab, plan bullets, tags, tile backs, hover colour of giant letters.
- **Grapefruit Ink** (fruit-ink): grapefruit darkened for text and thin marks on white or snow (receipt totals, strike line, stamp, links inside app screens) where plain grapefruit fails contrast.
- **Grapefruit Shade** (fruit-shade): only for the BIBOOST backdrop word on the grapefruit block, a tone-on-tone print.

### Neutral
- **Snow** (snow): page background, light blocks, text on navy.
- **Receipt Paper** (paper): the receipt's paper, a hair warmer than white.
- **White** (white): app screens, plan cards, form fields.
- **Screen Tint** (screen-tint): recessed areas inside app screens (link box, chat background, push notification).
- **Slate Ink** (ink-2): secondary text on snow and white (receipt sub-labels, step copy, table heads).
- **Mist Ink** (ink-3): secondary text on navy.
- **App Peach, App Frost, App Ink Dim, App Ink Mute, OK, Bad** (app-*): the global tokens of the inner product pages (accent, focus, secondary and tertiary text, status). They predate the home and diverge from the brand grapefruit; see Do's and Don'ts.

### Named Rules
**The Three Sheets Rule.** Every section is one flat block of navy, grapefruit or snow, edge to edge. Adjacent blocks never share a colour.

**The Ink Split Rule.** Grapefruit as a surface or on navy uses fruit; grapefruit as text or a thin mark on snow, paper or white uses fruit-ink. Snow text on grapefruit only at display size (the emphasised words of a headline), never body copy.

**The Emphasis Is Colour Rule.** Emphasis inside headings is a colour change (grapefruit on snow/navy, snow on grapefruit), never italics.

## Typography

**Display Font:** Outfit (with system-ui)
**Body Font:** Outfit (with system-ui, -apple-system, Segoe UI)
**Label Font:** Barlow Condensed (with Arial Narrow)
**Hand Font:** Caveat (with cursive)

**Character:** A round, heavy geometric sans set tight and loud, against a narrow till-roll condensed for every label and figure outline; a single handwriting face signs the page.

### Hierarchy
- **Display** (800, fills viewport width, 0.86): the giant section words (ECOSISTEMA, PIANI, BIBOOST) sized by letter count to span the screen; the intro mark and backdrop words follow the same voice.
- **Headline** (800, clamp(46px, 6.1vw, 96px), 0.93): the promise on the receipt block. One per page.
- **Title** (700, clamp(32px, 4.4vw, 64px), 1.02): section headings, max about 16em.
- **Step** (800, clamp(28px, 2.7vw, 42px), 1.04): headings of the "Come funziona" steps and sector names.
- **Body** (400, 18px, 1.6): home copy, max 30 to 34em. Inner pages use Body App (300, 16px, 1.55).
- **Label** (Barlow Condensed 600, 13 to 17px, 0.06 to 0.14em, uppercase): receipt lines and totals, table heads, field labels, plan targets, footer column heads.
- **Outline Figure** (Barlow Condensed 500, clamp(48px, 6vw, 84px), transparent fill with 1.4px stroke): numbered rows; fills with grapefruit on hover. The footer BIBOOST uses the same outline treatment at display size.
- **Hand** (Caveat 600, clamp(34px, 4.6vw, 72px), rotated -4 to -8deg): the slogan under the intro, the receipt stamp, short margin notes.

### Named Rules
**The Till Roll Rule.** Uppercase belongs to Barlow Condensed labels and to button/nav text; Outfit headings and body are never set in caps.

**The Signature Rule.** Caveat is handwriting: slogans, stamps and margin notes, always slightly rotated. It never carries a heading or an explanation.

**The Tabular Figures Rule.** Money and counts are set with tabular numerals (receipt, payment tables, plan prices).

## Layout

Full-bleed blocks with vertical padding of clamp(96px, 14vh, 160px); content sits in a wrap of max 1440px with side padding clamp(20px, 5vw, 72px). Giant words break out of the wrap and run edge to edge. Two-column compositions are asymmetric (about 1.08fr / 0.92fr for promise and receipt; 380px sticky receipt rail beside steps of 78vh each). The fixed header carries brand, three desktop nav links and an Accedi pill, plus a round menu button that opens a full-screen grapefruit menu with a circular clip reveal; a rotating "SCROLL DOWN" badge follows the cursor, and a vertical copyright line runs on the right edge.

Responsive: at 1020px the desktop nav hides (menu only); at 960px all two-column grids stack and the sticky receipt collapses into a single-line strip (current line left, running total right, dashed divider); at 720px the tile grid becomes 4x8 with 3px gaps; at 640px sector tabs go to a 2-column grid and footer columns to two; at 560px headline, buttons, receipt padding and stamp shrink.

## Elevation & Depth

Blocks are flat; depth belongs only to printed objects lying on them. The receipt casts a long soft drop-shadow (it is masked paper, so filter: drop-shadow follows the zigzag edge); app screens and the demo card carry a deep, low-opacity navy shadow; plan cards lift on hover with a pointer-following glare. The grain overlay (multiply, 9% opacity, animated in 4 steps) sits above everything as print texture.

### Shadow Vocabulary
- **Receipt on colour** (`filter: drop-shadow(0 34px 40px rgba(5, 12, 30, 0.45))`): the hero receipt on grapefruit.
- **Receipt on snow** (`filter: drop-shadow(0 24px 30px rgba(19, 37, 74, 0.18))`): the sticky rail receipt.
- **App screen** (`box-shadow: 0 30px 50px -28px rgba(19, 37, 74, 0.45), 0 2px 6px rgba(19, 37, 74, 0.06)`): HTML-drawn app screens.
- **Card hover** (`box-shadow: 0 30px 60px -30px rgba(19, 37, 74, 0.35)`): plan cards on hover only.
- **Form panel** (`box-shadow: 0 40px 80px -40px rgba(19, 37, 74, 0.45)`): the demo form card on grapefruit.

### Named Rules
**The Paper Only Rule.** Only objects that read as paper or a device screen cast shadows. Blocks, text, buttons and tiles stay flat.

## Shapes

Two families: full pills (99px) for every interactive control, tag and chip; generous soft rectangles for objects (22px screens and plan cards, 24px demo panel, 12 to 16px inner fields, link boxes and chat bubbles with one 4px tail corner). The receipt is the exception: square top corners and a zigzag torn bottom edge cut by a CSS mask (18px teeth, 12px deep), ruled with dashed (head, 2px), dotted (lines, 1px) and solid (total, 3px) navy rules. Intro tiles are 10px (8px on phones) rounded squares with a 1px inner hairline. Icons are single-stroke SVG, 2px at 24, round caps and joins.

## Components

### Buttons
Confident, large and round.
- **Shape:** full pill, 60px tall (54px under 560px), 19px Outfit 700.
- **Primary:** navy fill, snow text; hover inverts to snow fill, navy text. Arrow icon slides 5px right on hover.
- **Outline:** 2px navy border, navy text; hover fills navy.
- **Pill (card CTA):** 1.5px currentColor border, 14px uppercase 700, 0.1em tracking; hover fills grapefruit with navy text.
- **Inner pages:** 44px pill with 1px border, 12px uppercase, navy solid turning App Peach on hover.
- **Focus:** 2px currentColor outline, 5px offset on the home; 2px App Peach outline, 3px offset on inner pages.

### Tabs and Chips
- **Sector tabs:** outlined snow pills on navy (1.5px, 30% snow); the active tab gets a grapefruit pill that slides between tabs (shared layout animation) with navy text.
- **Chips:** small outlined pills inside app screens; the WhatsApp chip is solid navy.
- **Tag:** grapefruit pill, 12px uppercase, marks the featured plan.

### Cards / Containers
- **Plan card:** white, 22px corners, 1.5px navy-16% border, grapefruit dot bullets, price in Outfit 800; the featured plan is solid navy with grapefruit accents.
- **App screen:** white, 22px corners, 1px navy-10% border, condensed uppercase title bar with a grapefruit dot; recessed parts in Screen Tint.

### Inputs / Fields
- **Inner pages:** white, 1px navy-28% border, 12px corners, 44px tall; focus shifts border to App Frost with a 3px soft ring. Labels are condensed uppercase.

### Navigation
- **Header:** fixed, colour inherits from the block beneath (transparent over the intro). Links are 14px uppercase 600 with an underline that draws left to right; Accedi is an outlined pill. The round menu button rotates 90deg on hover.
- **Full-screen menu:** grapefruit, circular clip reveal from the menu button, items in Outfit 800 rising in sequence, footer pills for login, signup, demo, client area.

### The Receipt (signature)
Paper (paper) with faint horizontal print lines, condensed uppercase header with an outlined "Esempio" tag, line items with Outfit name, condensed sub-label and Outfit 800 figure, a grapefruit-ink strike line through the old cost, a 3px rule over the total in Outfit 800 grapefruit-ink, and a Caveat stamp in a circle. It prints line by line on load. As a sticky rail it dims unread lines to 40%, highlights the current line with a grapefruit 16% wash, and lights the total at the end.

### The Tile Intro (signature)
Navy-tile grid that flips (0.9s, soft exit curve) to grapefruit backs carrying either a slice of the BIBOOST mark or a small stroke icon (heart, chat, share, star). The static HTML shell renders the same grid so there is no flash before React.

## Do's and Don'ts

### Do:
- **Do** build each section as one full-bleed navy, grapefruit or snow block, alternating colours.
- **Do** use fruit-ink (not fruit) for grapefruit text and thin marks on snow, paper or white.
- **Do** set headings in Outfit 700/800 with negative tracking and mark emphasis with colour only.
- **Do** use Barlow Condensed uppercase for labels and Caveat only for slogans, stamps and margin notes.
- **Do** make every button, tab, chip and tag a full pill.
- **Do** animate with the single exit curve cubic-bezier(0.16, 1, 0.3, 1); content prints, writes, rises or flips, and respects reduced motion.
- **Do** draw app screens in HTML on white 22px cards rather than using screenshots.
- **Do** label example numbers as "Esempio" or simulation on the receipt itself.

### Don't:
- **Don't** put gradients, glass or photography behind blocks; the only texture is the print grain.
- **Don't** cast shadows from blocks, text, buttons or tiles; only paper objects and screens lift.
- **Don't** set Outfit in italics or capitals for emphasis.
- **Don't** use grapefruit (fruit) for body text on snow or white, or snow body text on grapefruit.
- **Don't** introduce new accent hues; status green and red stay inside product pages.
