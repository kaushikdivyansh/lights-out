# Chapter layout

Decided on 2026-11-03 from a prototype (`/proto/layouts`, since deleted), over three rounds of variants on the first-race, tyres, drivers, teams, tracks and driving-styles chapters.

## What we chose

Rhythm, with the Breakout and Tempo riffs, minus Breakout's tinted band.

- **Each section's shape follows its graphic.** Graphics that are wide and short at full width (ratio under 0.4: the weekend timeline, the start lights, the flags, the pit-stop timeline, the tyre lineup, the timing sectors, the braking comparison, the engine families) make a wide section. So does the track explorer, whose card goes two-pane on wide screens (the track left, the round and its details right) so it fits one screen. Everything else makes a split section. The shape is set per section in the page (`<ChapterSection wide>`), not measured in the browser, so nothing moves after load.
- **Split sections**, from 1024 px: the text stays pinned on one side while the graphic runs beside it, 5 : 8. Every second split section in a chapter is mirrored, so consecutive splits don't repeat one beat.
- **Wide sections**: the heading sits beside the text, and the graphic runs below at up to 80rem (1280 px), past the 72rem text column.
- **Tempo**: wide sections slow down with a 3.75rem heading, an 18 px lead and more space above and below. Split sections speed up with a 1.5rem heading, 15 px text and tighter spacing.
- **Header**: on a chapter page the header names the section you're reading, opens a list of the chapter's sections, and shows reading progress as a red line along its bottom edge.
- Phones stack every section as before.

## What we rejected

- **Book** (a sidebar with every chapter and section): useful for looking things up, but it reads like documentation, and it costs the text column 260 px.
- **Spread**, unvaried (every section split the same way): the user found it generic. Every block had the same shape.
- **Broadcast** (slanted sector tags, sector colours, figure captions): it added character but not variety, and three bright colours on every section got loud.
- **Bands** (heading over two-column text, graphic on a full-width tinted band): it gave up text-beside-graphic, which was the point of Spread.
- **Margin** (outlined section numbers in a left margin): it repeated what the section menu already shows, and it cost the column 128 px.
- **Breakout's tinted band** behind wide graphics: the user wasn't a fan. The graphic still breaks out past the column, with nothing behind it.
