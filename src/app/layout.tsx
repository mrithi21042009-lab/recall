import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "ECHO AI – Your Organization's Intelligent Memory",
  description:
    "AI-powered organizational memory platform for document intelligence, semantic retrieval, timeline synthesis, and forgotten knowledge discovery.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased selection:bg-sky-500/30 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
