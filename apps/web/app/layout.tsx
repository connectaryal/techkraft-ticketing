import type { Metadata } from "next"
import { Geist_Mono, Inter, Space_Grotesk } from "next/font/google"

import "@workspace/ui/globals.css"
import { cn } from "@workspace/ui/lib/utils"
import { ThemeProvider } from "@/components/theme-provider"
import { SiteHeader } from "@/components/layout/site-header"
import { SiteFooter } from "@/components/layout/site-footer"
import { BookingProvider } from "@/lib/booking-store"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
})

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700"],
})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: "TechKraft Live — Pulse Live: Symphony Night 2026",
  description:
    "Direct box-office tickets for Pulse Live: Symphony Night 2026 at Harbor Hall Auditorium, Seattle.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased font-sans",
        inter.variable,
        spaceGrotesk.variable,
        fontMono.variable
      )}
    >
      <body className="min-h-svh flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <BookingProvider>
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </BookingProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
