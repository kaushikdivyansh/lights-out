/*
  Every UI icon is from Lucide and draws its lines 1.5px thick on screen, whatever its size, so the
  chevrons, the theme toggle and the play button read as one set. (Lucide's default scales the line
  with the icon, which gave 1px at 12px and 1.75px at 21px.) Spread it onto the icon:
  <ChevronDown size={12} {...ICON_STROKE} />.

  The arrows in running text are the exception: `Arrow` scales with the text and matches its weight.
*/
export const ICON_STROKE = { absoluteStrokeWidth: true, strokeWidth: 1.5 } as const;
