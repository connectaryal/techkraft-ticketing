import Link from "next/link"
import { Ticket } from "lucide-react"
import { Card, CardContent } from "@workspace/ui/components/card"
import { DEFAULT_EVENT_SLUG } from "@/lib/mock-data"

export default function EventNotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 lg:px-8">
      <Card>
        <CardContent className="flex flex-col items-center py-12">
          <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <Ticket className="size-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
            Concert not found
          </h1>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            The event you requested isn&apos;t currently on sale or the link may
            have changed.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/events/${DEFAULT_EVENT_SLUG}`}
              className="inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90"
            >
              View Featured Concert
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
            >
              Return Home
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
