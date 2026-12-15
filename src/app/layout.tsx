// For adding custom fonts with other frameworks, see:
// https://tailwindcss.com/docs/font-family
import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Caveat } from "next/font/google";
import "./globals.css";
import "./experience.css";
import "./flow.css";
import "lenis/dist/lenis.css";
import AlbumAtmosphere from "@/components/portfolio/AlbumAtmosphere";

import SmoothScroll from "@/components/scroll/SmoothScroll";
import ScrollToTop from "@/components/scroll/ScrollToTop";
import { SpotifyWarning } from "@/components/admin/spotify-warning";

const fontSans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-script",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://bypixel.dev"),
  title: "bypixel.dev",
  description:
    "Welcome to my personal website, a portfolio and blog showcasing my work as a software developer. Explore my projects, tutorials, and insights into the world of programming. Join me on this journey of coding and creativity!",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="icon" type="image/x-icon" href="/favicon.ico" />
      </head>
      <body className={`${fontSans.variable} ${fontMono.variable} ${caveat.variable} antialiased`}>
        <AlbumAtmosphere>
          <SmoothScroll>
            {children}
            <ScrollToTop />
          </SmoothScroll>
        </AlbumAtmosphere>
        <SpotifyWarning />
      </body>
    </html>
  );
}
