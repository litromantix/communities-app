import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Navbar from "./components/Navbar";
import Link from "next/link";
import "./globals.css";
import PwaProvider from "./components/PwaProvider";
import { Suspense } from "react";
import NavbarLoading from "./components/NavbarLoading";
import { THEME_BOOTSTRAP } from "@/lib/theme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bilkent Comms",
  description: "Find and join communities of Bilkent students.",
  applicationName: "Bilkent Comms",
  appleWebApp: { capable:true, title:"Bilkent Comms", statusBarStyle:"default" },
  icons: { apple:"/icons/apple-touch-icon.png", icon:"/icons/icon-192.png" },
};

export const viewport:Viewport={themeColor:"#4f46e5"};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head><script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} /></head>
      <body className="min-h-dvh flex flex-col">
        <PwaProvider>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:px-5 focus:py-3 focus:text-indigo-700 dark:focus:text-indigo-300">Skip to content</a>
        <Suspense fallback={<NavbarLoading />}><Navbar /></Suspense>
        <div id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
          {children}
        </div>
        <footer className="border-t border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-slate-500 dark:text-slate-400"><span className="font-semibold text-slate-800 dark:text-slate-100">Bilkent Comms</span> · Find your people on campus.</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1 font-medium text-indigo-600 dark:text-indigo-400">
              <Link href="/communities" className="py-2 hover:text-indigo-800 dark:hover:text-indigo-200">Explore</Link>
              {/* <Link href="/rules" className="py-2 hover:text-indigo-800 dark:hover:text-indigo-200">Community rules</Link> */}
              {/* <Link href="/privacy" className="py-2 hover:text-indigo-800 dark:hover:text-indigo-200">Privacy</Link> */}
              <Link href="/support" className="py-2 hover:text-indigo-800 dark:hover:text-indigo-200">Support &amp; contact</Link>
              <Link href="/install" className="py-2 hover:text-indigo-800 dark:hover:text-indigo-200">Install app</Link>
            </nav>
          </div>
        </footer>
        </PwaProvider>
      </body>
    </html>
  );
}
