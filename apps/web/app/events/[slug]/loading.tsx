import { Skeleton } from "@workspace/ui/components/skeleton"

export default function EventDetailsLoading() {
  return (
    <div>
      <section className="border-b border-border bg-secondary/35">
        <div className="container mx-auto space-y-6 py-10">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-6 w-40 rounded-full" />
          </div>
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </section>

      <section className="container mx-auto py-12">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <Skeleton className="h-96 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
          <div className="lg:col-span-4">
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        </div>
      </section>
    </div>
  )
}
