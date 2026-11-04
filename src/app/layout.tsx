import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import { LucideProvider } from "lucide-react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Link from "next/link";
import { LogoLights } from "@/components/LogoLights";
import { SectionNav } from "@/components/SectionNav";
import { THEME_SCRIPT, ThemeToggle } from "@/components/theme";
import { UNIT_CSS, UNIT_SCRIPT, UnitToggle } from "@/components/units";
import { RESUME_SCRIPT } from "@/lib/resume";
import { statsAsOf } from "@/lib/results";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Both with stand-ins from globals.css, measured against the site's own text: the generated ones
// set body copy 2% too wide, and Geist Mono's is Arial, so uppercase labels came out a third too
// wide and wrapped until it loaded.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  // "optional": a page uses Geist only if it has arrived by first paint (it's preloaded, so on most connections
  // it has), and otherwise keeps the stand-in until the next page. Swapping late re-wrapped paragraphs and moved
  // what was below them, worst under the big track explorer on a slow connection.
  display: "optional",
  adjustFontFallback: false,
  fallback: ["Geist Fallback"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  adjustFontFallback: false,
  fallback: ["Geist Mono Fallback"],
});

// Headings and the wordmark: Saira, squared and slightly wide, like a timing screen. One instance
// (112% wide, weight 600, Latin) from Google Fonts, self-hosted: the variable font from
// next/font/google carries every width and weight, over twice the size, and its fallback is sized
// for the normal width, so headings re-wrapped when it loaded. Licence: fonts/Saira-OFL.txt.
const saira = localFont({
  src: "./fonts/saira-112-600.woff2",
  weight: "600",
  // the file still carries its width axis: pin it at 112%, as Google's own CSS for it does
  declarations: [{ prop: "font-stretch", value: "112%" }],
  // the generated fallback is sized for the file's normal width, so headings re-wrapped when Saira
  // arrived: globals.css has one sized for 112%
  adjustFontFallback: false,
  variable: "--font-saira",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} · Formula 1, explained from zero`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["Formula 1", "F1", "F1 for beginners", "F1 explained", "how F1 works", "F1 rules", "F1 glossary", "2026 F1 season"],
  category: "sports",
  // "./" resolves against each page's own path, so every page's og:url is its own address without restating openGraph
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_GB", url: "./" },
  twitter: { card: "summary_large_image" },
  // lap times and car numbers aren't phone numbers
  formatDetection: { telephone: false },
  // the icons themselves are file conventions in this folder: favicon.ico, icon.svg, apple-icon.png
};

// Tints the phone's browser bar to match the page in either theme.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafb" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e10" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script may set data-theme before React hydrates.
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${saira.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* shows speeds in a saved mph choice from the first frame (components/units.tsx) */}
        <script dangerouslySetInnerHTML={{ __html: UNIT_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: UNIT_CSS }} />
        {/* picks the home page's "Continue with" label before paint (lib/resume.ts) */}
        <script dangerouslySetInnerHTML={{ __html: RESUME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        {/* Every Lucide icon draws its lines 1.5px thick on screen, whatever its size, so the chevrons, the
            theme toggle and the play button read as one set (Lucide's default scales the line with the icon:
            1px at 12px, 1.75px at 21px). Set here so a new icon gets it without asking; the arrows that
            scale with text, and those inside the banking diagram's own units, opt out. */}
        <LucideProvider absoluteStrokeWidth strokeWidth={1.5}>
        {/* On a phone, a chapter page's header makes room for the section menu: the wordmark shows only its lights,
            and Glossary moves to the foot of the chapter. Below 370px there isn't room for the name beside the
            controls on any page, so it shows only its lights there too. */}
        <header className="group/header sticky top-0 z-20 border-b border-line bg-bg/80 backdrop-blur-md">
          <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 sm:gap-4">
              <Link href="/" className="flex h-11 shrink-0 items-center gap-2 font-display text-base font-semibold sm:gap-2.5">
                <LogoLights />
                <span className="group-has-[[data-section-nav]]/header:max-sm:sr-only max-[369px]:sr-only">Lights Out</span>
              </Link>
              <SectionNav />
            </div>
            <div className="flex shrink-0 items-center gap-2 min-[400px]:gap-3 sm:gap-5">
              <Link
                href="/glossary"
                className="flex h-11 items-center text-sm text-ink-2 transition-colors group-has-[[data-section-nav]]/header:max-sm:hidden hover:text-ink"
              >
                Glossary
              </Link>
              <UnitToggle />
              <ThemeToggle />
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-ink-3 sm:flex-row sm:justify-between sm:px-6">
            <p>An independent fan guide. Not affiliated with Formula 1 or the FIA.</p>
            <p className="label">Speeds are simulated · Facts up to date {statsAsOf}</p>
          </div>
        </footer>
        </LucideProvider>
        {/* Vercel's visitor counts and real-user load times: cookieless, a few KB each, loaded after the page is
            interactive and served from this domain. They record nothing outside a Vercel deployment; in
            development they only log to the console. */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

