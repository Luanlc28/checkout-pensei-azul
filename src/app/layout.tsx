import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fredoka";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/600.css";
import "./globals.css";
import { MetaPixel } from "@/components/MetaPixel";

export const metadata: Metadata = {
  title: "PenseiAzul · Edição 001",
  description: "Caderno PenseiAzul Edição 001, com canetas brancas.",
  other: { "facebook-domain-verification": "71ieap9erlvvl0dteov5hyuayyfxr1" },
};

export const viewport: Viewport = { themeColor: "#050719" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen font-sans">
        {children}
        <MetaPixel />
      </body>
    </html>
  );
}
