import { Card, CardContent, CardHeader } from "@workspace/ui/components/card"
import { Separator } from "@workspace/ui/components/separator"
import { Skeleton } from "@workspace/ui/components/skeleton"

export default function EventDetailsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading event ticket availability">
      {/* Editorial Box-Office Hero Skeleton */}
      <section className="border-b border-border bg-secondary/35">
        <div className="container mx-auto py-8 lg:py-12">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-6 w-44 rounded-full" />
          </div>

          <div className="grid gap-6 pt-8">
            <Skeleton className="h-3.5 w-64" />
            <Skeleton className="h-11 w-3/4 max-w-2xl sm:h-12" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-full max-w-2xl" />
              <Skeleton className="h-4 w-2/3 max-w-xl" />
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-3 sm:gap-6">
              {[0, 1, 2].map((index) => (
                <div key={index} className="flex items-start gap-2.5">
                  <Skeleton className="mt-0.5 size-4 rounded" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-4 w-40" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Ticket Selection + Summary Skeleton */}
      <section className="border-b border-border bg-background">
        <div className="container mx-auto py-10 lg:py-12">
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7 xl:col-span-8">
              <div className="space-y-2">
                <Skeleton className="h-7 w-52" />
                <Skeleton className="h-4 w-96 max-w-full" />
              </div>

              {/* Venue Zone Map Skeleton */}
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-3.5 w-20" />
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-3.5 w-20" />
                  </div>
                  <Skeleton className="h-3.5 w-44" />
                </div>
                <div className="bg-secondary/25 px-6 py-8">
                  <div className="mx-auto flex max-w-[640px] flex-col items-center gap-4">
                    <Skeleton className="h-12 w-56 rounded-b-2xl" />
                    <Skeleton className="h-16 w-4/5 rounded-xl" />
                    <Skeleton className="h-24 w-11/12 rounded-xl" />
                    <Skeleton className="h-16 w-full rounded-xl" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 border-t border-border bg-background/60 px-5 py-3">
                  <Skeleton className="h-8 w-24 rounded-lg" />
                  <Skeleton className="h-8 w-28 rounded-lg" />
                  <Skeleton className="h-8 w-36 rounded-lg" />
                </div>
              </div>

              {/* Ticket Tier Card Skeletons */}
              <div className="space-y-3">
                <Skeleton className="h-4 w-52" />
                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-border bg-card p-5 sm:p-6"
                  >
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex-1 space-y-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Skeleton className="h-5 w-28" />
                          <Skeleton className="h-4 w-36" />
                          <Skeleton className="h-5 w-24 rounded-full" />
                        </div>
                        <Skeleton className="h-4 w-11/12" />
                        <div className="grid gap-2 pt-1 sm:grid-cols-2">
                          <Skeleton className="h-3.5 w-44" />
                          <Skeleton className="h-3.5 w-40" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-4 border-t border-border pt-4 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                        <div className="space-y-1 sm:text-right">
                          <Skeleton className="h-7 w-16" />
                          <Skeleton className="h-3 w-14" />
                        </div>
                        <Skeleton className="h-9 w-28 rounded-lg" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Sticky Booking Summary Skeleton */}
            <div className="lg:col-span-5 xl:col-span-4">
              <Card>
                <CardHeader className="space-y-2.5 pb-4">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-4 w-56" />
                  <Skeleton className="h-3.5 w-48" />
                  <Skeleton className="h-3.5 w-44" />
                </CardHeader>
                <CardContent className="space-y-5">
                  <Separator />
                  <div className="space-y-3 py-3">
                    <div className="flex justify-between">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                    <div className="flex justify-between">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  </div>
                  <Separator />
                  <div className="space-y-2.5">
                    <div className="flex justify-between">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                    <div className="flex justify-between">
                      <Skeleton className="h-5 w-28" />
                      <Skeleton className="h-6 w-20" />
                    </div>
                  </div>
                  <Skeleton className="h-11 w-full rounded-lg" />
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
