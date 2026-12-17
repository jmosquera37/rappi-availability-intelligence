import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rappi Availability Intelligence",
  description: "Dashboard de monitoreo para la métrica synthetic_monitoring_visible_stores (observaciones en America/Bogota).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="antialiased">{children}</body>
    </html>
  );
}
