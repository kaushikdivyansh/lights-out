import type { CSSProperties, InputHTMLAttributes } from "react";

/*
  The site's slider: a native range input (so keyboard, touch and screen readers work as they always do),
  drawn by .range in globals.css with a thin track, an ink thumb, and the track filled up to the thumb.

  A slider that runs between two opposites (understeer to oversteer) fills from its middle, or from `from`,
  so the fill shows how far from neutral it is rather than an amount growing from the left.
*/
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** Fill from this value to the thumb instead of from the minimum. */
  from?: number;
};

export function Range({ from, className = "", style, ...props }: Props) {
  const min = Number(props.min ?? 0);
  const max = Number(props.max ?? 100);
  const at = (x: number) => Math.min(1, Math.max(0, (x - min) / (max - min || 1)));
  const v = at(Number(props.value ?? min));
  const f = from === undefined ? 0 : at(from);
  return (
    <input
      type="range"
      {...props}
      className={`range ${className}`}
      style={{ ...style, "--a": Math.min(f, v), "--b": Math.max(f, v) } as CSSProperties}
    />
  );
}
