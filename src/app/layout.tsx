import type { Metadata, Viewport } from "next";
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegistrar } from "@/components/pwa/PwaSupport";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#071E26",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Om Sai Fancy Dress — Theatrical Costume Rentals & Wardrobe",
  description:
    "Festive, stage-ready fancy dress costumes for schools, annual days, mythological dramas, folk dances, and family celebrations.",
  applicationName: "Om Sai Fancy Dress",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Om Sai Dress",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen bg-ivory-100 text-[#182026] antialiased selection:bg-marigold-400/40 selection:text-peacock-900">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
