import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import { VideoSplash } from "@/components/VideoSplash";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aasaan (ஆசான்) — Workshop Voice Intelligence",
  description:
    "Record workshop repairs by voice across 23 Indian languages. Ask in your language and hear owner-approved fixes with safety warnings and offline support.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Aasaan",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icon.png",
    apple: "/icon-512.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#141845",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen overflow-x-hidden overscroll-none antialiased selection:bg-amber-200 selection:text-[#141845]">
        <div className="app-bg-layer no-print" aria-hidden="true" />
        <PwaRegistrar />
        <VideoSplash />
        <div className="relative z-10 min-h-screen">{children}</div>
      </body>
    </html>
  );
}
