import { Skeleton } from "@workspace/ui/components/skeleton"

export default function HomeLoading() {
  return (
    <div aria-busy="true" aria-label="Loading concert details">
      {/* Hero Skeleton */}
      <section className="relative overflow-hidden border-b border-border bg-neutral-950 text-white">
        <div className="container relative flex min-h-[640px] flex-col justify-between gap-10 py-10 lg:min-h-[calc(100svh-4.5rem)] lg:py-14">
          {/* Top Editorial Masthead */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-24 bg-white/10" />
              <Skeleton className="h-4 w-44 bg-white/10" />
            </div>
            <Skeleton className="h-4 w-52 bg-white/10" />
          </div>

          {/* Main Asymmetric Grid */}
          <div className="grid items-end gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left: Title, Subtitle & CTAs */}
            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-3">
                <Skeleton className="h-12 w-11/12 max-w-xl bg-white/10 sm:h-14" />
                <Skeleton className="h-12 w-3/4 max-w-md bg-white/10 sm:h-14" />
              </div>

              <div className="space-y-2">
                <Skeleton className="h-5 w-full max-w-xl bg-white/10" />
                <Skeleton className="h-5 w-2/3 max-w-md bg-white/10" />
              </div>

              <Skeleton className="h-4 w-64 bg-white/10" />

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Skeleton className="h-12 w-56 rounded-lg bg-white/15" />
                <Skeleton className="h-12 w-32 rounded-lg bg-white/10" />
              </div>
            </div>

            {/* Right: Box-Office Availability Sheet */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-white/15 bg-neutral-950/80">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-36 bg-white/10" />
                    <Skeleton className="h-3 w-44 bg-white/10" />
                  </div>
                  <Skeleton className="h-6 w-24 rounded-md bg-white/10" />
                </div>

                <div className="divide-y divide-white/10">
                  {[0, 1, 2].map((index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-28 bg-white/10" />
                        <Skeleton className="h-3 w-40 bg-white/10" />
                      </div>
                      <div className="flex items-center gap-4">
                        <Skeleton className="h-3.5 w-14 bg-white/10" />
                        <Skeleton className="h-4 w-12 bg-white/10" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Event Details Strip */}
          <div className="grid grid-cols-1 gap-4 border-t border-white/15 pt-6 sm:grid-cols-3 sm:gap-6">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-start gap-3">
                <Skeleton className="mt-0.5 size-4 rounded bg-white/10" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3 w-16 bg-white/10" />
                  <Skeleton className="h-4 w-44 bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Ticket Category Preview Skeleton */}
      <section className="border-b border-border bg-background">
        <div className="container py-16">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2.5">
              <Skeleton className="h-8 w-52" />
              <Skeleton className="h-4 w-80 max-w-full" />
            </div>
            <Skeleton className="h-4 w-44" />
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="flex flex-col justify-between rounded-xl border border-border bg-card p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-2">
                      <Skeleton className="h-5 w-28" />
                      <Skeleton className="h-3.5 w-36" />
                    </div>
                    <Skeleton className="h-7 w-16" />
                  </div>
                  <div className="mt-4 space-y-2">
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="h-3.5 w-4/5" />
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
