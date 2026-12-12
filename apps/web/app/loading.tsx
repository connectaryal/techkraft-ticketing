import { Skeleton } from "@workspace/ui/components/skeleton"

export default function HomeLoading() {
  return (
    <div>
      <section className="border-b border-border bg-neutral-950/95">
        <div className="container flex min-h-[600px] flex-col justify-between gap-10 py-12">
          <Skeleton className="h-6 w-64 bg-white/10" />
          <div className="grid items-end gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <Skeleton className="h-14 w-3/4 bg-white/10" />
              <Skeleton className="h-6 w-2/3 bg-white/10" />
              <div className="flex gap-3 pt-2">
                <Skeleton className="h-12 w-48 bg-white/10" />
                <Skeleton className="h-12 w-32 bg-white/10" />
              </div>
            </div>
            <div className="lg:col-span-5">
              <Skeleton className="h-60 w-full rounded-xl bg-white/10" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Skeleton className="h-10 w-full bg-white/10" />
            <Skeleton className="h-10 w-full bg-white/10" />
            <Skeleton className="h-10 w-full bg-white/10" />
          </div>
        </div>
      </section>

      <section className="container py-16">
        <Skeleton className="h-8 w-56" />
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
        </div>
      </section>
    </div>
  )
}
