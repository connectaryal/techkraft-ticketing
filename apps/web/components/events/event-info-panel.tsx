import { Clock, Info } from "lucide-react"
import type { LiveConcertEvent } from "@/lib/event-adapter"

interface EventInfoPanelProps {
  event: LiveConcertEvent
}

export function EventInfoPanel({ event }: EventInfoPanelProps) {
  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center gap-2">
          <Clock className="size-4 text-brand" aria-hidden="true" />
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Evening Schedule
          </h2>
        </div>

        <ol className="divide-y divide-border rounded-xl border border-border bg-card">
          {event.schedule.map((slot) => (
            <li
              key={slot.time}
              className="grid gap-1 px-5 py-4 sm:grid-cols-12 sm:items-baseline sm:gap-4"
            >
              <span className="font-mono text-sm font-medium text-brand tabular-nums sm:col-span-3">
                {slot.time}
              </span>
              <div className="sm:col-span-9">
                <p className="text-sm font-semibold text-foreground">
                  {slot.title}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {slot.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-4 lg:col-span-5">
        <div className="flex items-center gap-2">
          <Info className="size-4 text-brand" aria-hidden="true" />
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Venue & Admission
          </h2>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm font-semibold text-foreground">
            {event.venueName}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {event.venueAddress}, {event.city}
          </p>

          <ul className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
            {event.venueNotes.map((note) => (
              <li key={note} className="flex items-start gap-2.5">
                <span
                  className="mt-2 size-1.5 shrink-0 rounded-full bg-foreground/40"
                  aria-hidden="true"
                />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
