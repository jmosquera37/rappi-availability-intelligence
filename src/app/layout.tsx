import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rappi Availability Intelligence",
  description: "Dashboard y análisis de la métrica synthetic_monitoring_visible_stores.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="antialiased bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
