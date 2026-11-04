# Lights Out

A visual guide to Formula 1 for people who have never watched a race, at [lightsout.fyi](https://lightsout.fyi). Each chapter teaches one idea with a small graphic you can play with: the start lights, a corner from braking point to exit, a car that comes apart as you scroll, every track on the 2026 calendar as a 3D model you can turn.

It's a fan project. It isn't affiliated with Formula 1 or the FIA, and it makes no money.

## Running it

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000. Production builds use https://lightsout.fyi for canonical URLs, share links and the sitemap; set `NEXT_PUBLIC_SITE_URL` to override it. The icons are drawn as SVGs and rendered by `node scripts/icons/make.mjs`.

## Where things are

- `src/app/<chapter>/page.tsx`: one folder per chapter. The copy lives here, next to the graphics it introduces.
- `src/lib/`: the facts the pages draw on (the season, teams, drivers, calendar, tyres, glossary), so a number is written down once.
- `src/components/<chapter>/`: the graphics.
- `blender/`: scripts that build and render the car, tyres and tracks headlessly. Each script's docstring has the command that runs it. Their output is checked in under `public/`, so the site doesn't need Blender to build.

Glossary terms are linked from the copy with `[[slug]]` or `[[slug|label]]`, which `RichText` turns into a word you can hover, tap or focus to see the definition, with a link to `/glossary/<slug>`.

## Facts and sources

The car's dimensions come from the FIA's 2026 Technical Regulations; `blender/spec_2026.py` cites the article for each one. Track shapes are from [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT), heights from open terrain models via OpenTopoData, corner numbers from MultiViewer and sector lines from OpenF1. The full credits are at the foot of the tracks chapter.

The headings are set in [Saira](https://fonts.google.com/specimen/Saira), under the SIL Open Font License (`src/app/fonts/Saira-OFL.txt`). Body text is Geist.
