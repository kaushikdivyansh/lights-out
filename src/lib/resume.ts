import { chapters } from "./chapters";

/*
  Where a returning reader picks up, worked out twice: in React (progress.tsx) and in <head> before the
  page paints (RESUME_SCRIPT), so the home page's button shows the right chapter from the first frame
  instead of switching from "Start with" to "Continue with" once React has read localStorage.
*/

export const PROGRESS_KEY = "lights-out:progress";

const ORDER = chapters.map((c) => c.slug);

/**
 * The slug to resume at, from the stored progress: the last chapter opened if it isn't finished, otherwise the next
 * unread one after it. Null for a new reader, or one who has read everything. It refers to nothing outside itself,
 * because its source is also inlined into RESUME_SCRIPT.
 */
export function resumeSlug(stored: string | null, order: string[]): string | null {
  let p;
  try {
    p = JSON.parse(stored || "null");
  } catch {
    return null;
  }
  if (!p || !Array.isArray(p.read)) return null;
  const read = p.read;
  const last = typeof p.last === "string" && order.indexOf(p.last) >= 0 ? p.last : null;
  if (!last && read.length === 0) return null;
  if (last && read.indexOf(last) < 0) return last;
  const from = last ? order.indexOf(last) + 1 : 0;
  for (let i = 0; i < order.length; i++) {
    const slug = order[(from + i) % order.length];
    if (read.indexOf(slug) < 0) return slug;
  }
  return null;
}

export const resumeFrom = (stored: string | null) => resumeSlug(stored, ORDER);

/** Inline in <head>: marks <html data-resume="slug"> before first paint, for the CSS that picks ResumeLink's label. */
export const RESUME_SCRIPT = `(function(){try{var s=(${resumeSlug.toString()})(localStorage.getItem(${JSON.stringify(PROGRESS_KEY)}),${JSON.stringify(ORDER)});if(s)document.documentElement.dataset.resume=s}catch(e){}})()`;

/** Hides every label but the one the head script picked: one rule per chapter, since CSS can't compare two attributes. */
export const RESUME_CSS =
  "[data-resume-option]{display:none}" +
  chapters.map((c) => `html[data-resume="${c.slug}"] [data-resume-option="${c.slug}"]`).join(",") +
  `,html:not([data-resume]) [data-resume-option="start"]{display:inline-flex}`;
