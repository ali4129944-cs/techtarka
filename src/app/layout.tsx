import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CampusPulse | Campus Incident Intelligence Platform",
  description:
    "Many reports. One clear picture. Faster campus response. Turn scattered student reports into organized, evidence-aware campus incidents.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#090d16] text-slate-100">
        <Suspense
          fallback={
            <header className="h-[65px] border-b border-slate-800 bg-[#090d16]" />
          }
        >
          <Navbar />
        </Suspense>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-800/80 bg-[#090d16] py-6">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>
              CampusPulse — Evidence-aware campus incident intelligence. Human
              responders verify and resolve incidents.
            </p>
            <p className="text-slate-500">
              AI classification is advisory only. Seeded items are labeled DEMO
              DATA.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
