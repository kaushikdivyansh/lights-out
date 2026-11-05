import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

/*
  When a page's content last changed, for the sitemap's <lastmod>, read from git when the sitemap is built.

  Google only trusts lastmod while it stays accurate, so a date is given only when git knows it for certain, and
  left out otherwise. A shallow clone (Vercel clones only the last few commits) records its oldest commit as adding
  every file, so a file untouched since before it would get that commit's date: those dates are dropped.
*/

function git(args: string[]): string | undefined {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return undefined;
  }
}

let boundaries: Set<string> | undefined;

/** The commits a shallow clone was cut at. Empty for a full clone. */
function shallowBoundaries(): Set<string> {
  if (!boundaries) {
    const file = git(["rev-parse", "--git-path", "shallow"]);
    boundaries = new Set(file && existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : []);
  }
  return boundaries;
}

/** Parses `git log --format="%H %cI"` output, refusing a shallow clone's cut-off commit. */
function commitDate(out: string | undefined): Date | undefined {
  if (!out) return undefined;
  const [sha, date] = out.split("\n")[0].split(" ");
  if (shallowBoundaries().has(sha)) return undefined;
  return new Date(date);
}

/** The last commit that touched any of these files or folders. */
export function lastChanged(paths: string[]): Date | undefined {
  const present = paths.filter((p) => existsSync(p));
  if (present.length === 0) return undefined;
  return commitDate(git(["log", "-1", "--format=%H %cI", "--", ...present]));
}

/** The last commit that changed the lines from `start` to `end` (1-based, inclusive) of one file. */
export function linesLastChanged(file: string, start: number, end: number): Date | undefined {
  return commitDate(git(["log", "-1", "-s", "--format=%H %cI", "-L", `${start},${end}:${file}`]));
}

/** The latest of several dates, or nothing if any of them is unknown: an older known date would be wrong. */
export function latest(...dates: (Date | undefined)[]): Date | undefined {
  if (dates.some((d) => d === undefined)) return undefined;
  return new Date(Math.max(...dates.map((d) => d!.getTime())));
}
