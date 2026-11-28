import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai, Noto_Sans_Thai, Noto_Serif_Thai, Sarabun } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { PreferencesWatcher } from "@/components/PreferencesWatcher";
import { BRAND } from "@/lib/brand";
import { preferencesBootScript } from "@/lib/preferences";

const thai = IBM_Plex_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Alternative fonts a Learner can pick in Settings. Not preloaded: the browser
// only downloads one once a page actually uses it.
const sarabun = Sarabun({
  variable: "--font-sarabun",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});
const notoSans = Noto_Sans_Thai({ variable: "--font-noto-sans", subsets: ["thai", "latin"], display: "swap", preload: false });
const notoSerif = Noto_Serif_Thai({ variable: "--font-noto-serif", subsets: ["thai", "latin"], display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: BRAND.name, template: `%s · ${BRAND.name}` },
  description: BRAND.tagline,
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The boot script sets data-theme/data-font/data-font-size before hydration.
    <html
      lang="th"
      className={`${thai.variable} ${sarabun.variable} ${notoSans.variable} ${notoSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferencesBootScript }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans">
        <PreferencesWatcher />
        {children}
      </body>
    </html>
  );
}
