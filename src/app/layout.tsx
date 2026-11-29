import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fredoka";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "PenseiAzul · Edição 001",
  description: "Caderno PenseiAzul Edição 001, com canetas brancas de brinde.",
};

export const viewport: Viewport = { themeColor: "#050719" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
