import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Chakra_Petch, JetBrains_Mono, VT323 } from "next/font/google";
import "./globals.css";

const chakraPetch = Chakra_Petch({
  variable: "--font-game-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const vt323Pixel = VT323({
  variable: "--font-game-pixel",
  subsets: ["latin", "vietnamese"],
  weight: ["400"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-game-mono",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BoardGameDee",
  description: "Chơi Board Game trực tuyến cùng bạn bè trên BoardGameDee.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BoardGameDee",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/icons/icon-192.png?v=2", type: "image/png" }],
    apple: [
      { url: "/icons/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#020617",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${chakraPetch.variable} ${vt323Pixel.variable} ${jetbrainsMono.variable} h-full antialiased bg-slate-950`}
    >
      <body className="min-h-full flex flex-col font-sans bg-slate-950 text-slate-100">
        <Script src="/scripts/sakuga-core.js" strategy="afterInteractive" />
        {children}
      </body>
    </html>
  );
}
