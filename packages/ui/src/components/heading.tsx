import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const headingVariants = cva(
  "font-heading font-bold tracking-tight text-foreground",
  {
    variants: {
      size: {
        hero: "text-4xl leading-[1.06] sm:text-5xl lg:text-6xl",
        h1: "text-3xl leading-tight sm:text-4xl",
        h2: "text-2xl leading-tight sm:text-3xl",
        h3: "text-xl leading-snug font-semibold",
        h4: "text-lg leading-snug font-semibold",
      },
    },
    defaultVariants: {
      size: "h2",
    },
  }
)

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6"

const DEFAULT_TAG: Record<
  NonNullable<VariantProps<typeof headingVariants>["size"]>,
  HeadingTag
> = {
  hero: "h1",
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
}

type HeadingProps = React.ComponentProps<"h1"> &
  VariantProps<typeof headingVariants> & {
    as?: HeadingTag
  }

function Heading({ className, size = "h2", as, ...props }: HeadingProps) {
  const Component = as ?? DEFAULT_TAG[size ?? "h2"]

  return (
    <Component
      data-slot="heading"
      className={cn(headingVariants({ size }), className)}
      {...props}
    />
  )
}

export { Heading, headingVariants }
