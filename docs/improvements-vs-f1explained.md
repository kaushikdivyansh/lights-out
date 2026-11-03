# Improvements vs. f1explained.com

Handoff notes for building out this site (now Lights Out, at lightsout.fyi). Based on a review of https://f1explained.com on 2026-10-30.

## Context

- **Our site.** Next.js 16 + Tailwind v4 + `motion`. A visual guide to F1 for complete beginners. Chapters live in `src/lib/chapters.ts`, in two parts (reordered 2026-10-31 so a beginner learns to follow a race before the driving craft):
  - *Follow a race:* 01 Your first race, 02 The car, 03 The teams, 04 Tyres.
  - *Understand the driving:* 05 Corners, 06 Handling, 07 Driving styles.
- **f1explained.com.** a single page with hash anchors. Eight topic cards open modals of about 150 words of plain text each (What is F1, Teams, Tyres & Strategy, DRS & Overtaking, Flags & Rules, Pit Stops, Qualifying, Safety). Also has a 2026 teams/drivers grid, a race-weekend timeline, a points table, a 10-question quiz and a searchable glossary of about 24 terms. Emoji icons; no SVG, video, canvas or diagrams. Good meta description, OG image and JSON-LD.

## What to do better

### 1. Make every chapter visual and interactive
They explain everything in bullet points. Our edge is showing it.
- Each chapter should be built around at least one interactive or animated explainer, not decoration. Ideas:
  - Corners: drag a racing line through a corner and see the apex and exit speed change.
  - Handling: toggle understeer/oversteer on a top-down car.
  - Tyres: a stint simulator where lap times drop off as the tyre wears.
  - The car: an exploded view that comes apart as you scroll.
- Respect `prefers-reduced-motion`. Every animation needs a static fallback that still explains the idea.
- Use real SVG or illustrations, never emoji icons.

### 2. One URL per idea, for SEO and sharing
They put all content in modals on one URL, so none of it is linkable or rankable.
- Each chapter gets its own route (`/corners`, `/tyres`, ...) with its own `metadata` and a generated `opengraph-image`.
- Each glossary term gets its own page (`/glossary/undercut`), so we can rank for "what is an undercut in F1".
- Add JSON-LD (`Article` for chapters, `DefinedTerm` for glossary entries).

### 3. Go deeper than about 150 words
Their topics are shallow summaries. Ours should take a beginner from zero to understanding *why*: what it is, why it matters, how you spot it on TV.
- End each chapter with "What to watch for on race day": two or three things a viewer can now notice.

### 4. Cover the race-day basics we're missing
Our chapters are about driving craft and the car. They cover what a beginner needs to follow a Sunday race, and we don't.
- Add a chapter (or short track) such as "Watching your first race" covering:
  - Race weekend format, including sprint weekends.
  - Qualifying knockout (Q1/Q2/Q3).
  - Points.
  - Flags.
  - Safety car and VSC.
  - Pit stops.
  - The 2026 regulation changes (Overtake Mode replacing DRS, new power units).
- Do these visually too: an animated qualifying elimination, a flag simulator, a pit-stop timeline.

### 5. Accuracy and freshness
Their points table still says the driver with the fastest lap gets a bonus point. That was dropped for 2025, which makes them look stale.
- Keep season facts (teams, drivers, power units, points, tyre range) in one typed data file, e.g. `src/lib/season.ts`, so a yearly update is one edit.
- Show a "Facts current as of <season/date>" line.
- ~~Fix our own copy: the Tyres blurb said "Five compounds."~~ Done. Note: Pirelli dropped the C6 for 2026, so the dry range is five again (C1–C5); it now lives in `season.ts`.
- Check every rule claim against the current FIA sporting regulations before a chapter ships.

### 6. Put jargon help inline, not in a separate glossary
They have one glossary block at the bottom.
- Wrap jargon in chapter text with a term component. It shows the definition on hover or tap and links to the term page.
- Keep the definitions in one source (e.g. `src/lib/glossary.ts`) shared by the tooltips and the glossary pages.

### 7. Quizzes per chapter, and progress
They have one generic 10-question quiz.
- Add a short check (two or three questions) at the end of each chapter, tied to what it just taught.
- Track progress across chapters with `localStorage`: chapters done shown on the home page, plus a "Next chapter" link. Wrap storage access in try/catch.

### 8. Teams: tell each team's story
Their teams section is a grid of driver names and flags.
- Our Teams chapter should cover where each team came from, what it has won, its personality and its rivalries. Keep the roster data in the season file from item 5.

### 9. Craft baseline
- Mobile first: interactives must work with touch (drag targets of at least 44px, no hover-only info).
- Accessibility: keyboard-operable interactives, aria labels, sufficient contrast in dark and light themes.
- Performance: keep animations to `transform` and `opacity`, lazy-load heavy interactives below the fold, and watch Core Web Vitals.

## Status (2026-10-30)

- Done: items 5 and 6 (`season.ts`, `glossary.ts`, inline term cards linking to term pages), item 2 (per-chapter metadata, OG images, JSON-LD, `/glossary` and `/glossary/[slug]`, sitemap, robots), item 4 (Chapter 02 "Your first race"), item 3 for the chapters built so far, and the light theme from item 9.
- Since then: Handling, Tyres and The car are built (items 1 and 3), and the chapters are reordered into the two parts above, with the home page starting at Your first race.
- The teams (item 8) is built: a team explorer, a family tree of every name each factory raced under, a titles and wins chart, and the engine families. Roster and team principals live in `season.ts`; histories in `src/lib/teams.ts`.
- Driving styles is built: a V-vs-U corner comparison driven by the corner simulator (with combined grip for styled runs), trail braking on the grip circle, a two-drivers setup model, famous styles and 2026 energy management. All seven chapters planned here are now live; the drivers and tracks chapters came later, for nine in all.
- Still to do: item 7 (quizzes and progress), and from item 9 lazy-loading heavy interactives and measuring Core Web Vitals.

## Suggested order
1. Fix the tyres blurb and set up `season.ts` and `glossary.ts` (items 5 and 6 data).
2. Per-chapter routes, metadata and OG images (item 2).
3. Build out chapters with one interactive each (items 1 and 3), plus inline terms (item 6).
4. Add the race-day basics chapter (item 4).
5. Per-chapter quizzes and progress (item 7), then glossary pages.
