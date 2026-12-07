import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({
  src: [
    { path: "./fonts/inter-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/inter-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/inter-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--fonte-inter",
  display: "swap",
});

const anton = localFont({
  src: [{ path: "./fonts/anton.woff2", weight: "400", style: "normal" }],
  variable: "--fonte-anton",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "LENDATRAIN", template: "%s · LENDATRAIN" },
  description: "Prescrição e acompanhamento de treinamentos LENDATRAIN",
  applicationName: "LENDATRAIN",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/marca/icone-192.png", apple: "/marca/icone-192.png" },
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "LENDATRAIN", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${anton.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
