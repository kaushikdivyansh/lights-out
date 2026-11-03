import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { THEME_SCRIPT, ThemeToggle } from "@/components/theme";
import { UnitToggle } from "@/components/units";
import { season } from "@/lib/season";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Formula 1, explained from zero`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: { siteName: SITE_NAME, type: "website", locale: "en_GB" },
  twitter: { card: "summary_large_image" },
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
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-bg/80 backdrop-blur-md">
          <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href="/" className="flex h-11 items-center gap-2.5 text-[15px] font-semibold tracking-tight">
              <StartLights />
              Lights Out
            </Link>
            <div className="flex items-center gap-3 sm:gap-5">
              <span className="label hidden lg:block">Formula 1, explained from zero</span>
              <Link href="/glossary" className="flex h-11 items-center text-sm text-ink-2 transition-colors hover:text-ink">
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
            <p className="label">Speeds are simulated · Facts as of {season.asOf}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

/** Five red start lights, the brand mark. */
function StartLights() {
  return (
    <span aria-hidden className="flex gap-[3px]">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className="size-[5px] rounded-full bg-signal" />
      ))}
    </span>
  );
}
