import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { cookies } from "next/headers";
import { THEME_COOKIE, toTheme } from "@/lib/theme";
import "./globals.css";

// Designed so that similar letters (I, l, 1) are easy to tell apart.
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin", "latin-ext"],
  variable: "--font-atkinson",
});

export const metadata: Metadata = {
  title: { default: "English Tracker", template: "%s · English Tracker" },
  description: "Practise English and see your progress",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = toTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="en" className={atkinson.variable} data-theme={theme}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
