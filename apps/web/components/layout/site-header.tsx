"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowRight, Menu, Moon, Sun, Ticket, X } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { DEFAULT_EVENT_SLUG } from "@/lib/mock-data"
import { useBookingStore } from "@/lib/booking-store"

export function SiteHeader() {
  const pathname = usePathname()
  const { resolvedTheme, setTheme } = useTheme()
  const { totalSelectedTickets, activeEventSlug, isHydrated } =
    useBookingStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const ticketsHref = `/events/${activeEventSlug ?? DEFAULT_EVENT_SLUG}`
  const navItems = [
    { label: "Concert", href: "/" },
    { label: "Tickets", href: ticketsHref },
    { label: "My Bookings", href: "/bookings" },
  ]

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  function isActive(href: string) {
    if (href === "/") {
      return pathname === "/"
    }
    return pathname.startsWith(href)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="flex container items-center justify-between py-4">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-foreground transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-brand text-brand-foreground">
              <Ticket className="size-4" aria-hidden="true" />
            </span>
            <span>TechKraft <span className="text-brand text-xs">Live</span></span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-md p-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            type="button"
            aria-label="Toggle color theme"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <Sun className="size-4 hidden dark:block" aria-hidden="true" />
            <Moon className="size-4 block dark:hidden" aria-hidden="true" />
          </Button>

          {isHydrated && totalSelectedTickets > 0 ? (
            <Link
              href="/checkout"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-3.5 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Checkout</span>
              <span className="inline-flex min-w-5 items-center justify-center rounded bg-black/20 px-1.5 py-0.5 font-mono text-xs tabular-nums">
                {totalSelectedTickets}
              </span>
            </Link>
          ) : (
            <Link
              href={ticketsHref}
              className="inline-flex h-12 items-center gap-2.5 rounded-lg bg-brand px-6 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Ticket className="size-4" aria-hidden="true" />
              <span>Get Tickets</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          )}

          <Button
            variant="ghost"
            size="icon"
            type="button"
            className="md:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-border bg-background px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              )
            })}
            <Link
              href="/checkout"
              className="mt-1 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
            >
              Checkout
              {isHydrated && totalSelectedTickets > 0
                ? ` (${totalSelectedTickets})`
                : ""}
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}
