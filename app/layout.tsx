import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TripCommand — Design System",
  description: "Design token and core component library demo (Story 8.1)",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
