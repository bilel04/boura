import * as React from "react"

import { cn } from "@/lib/utils"

// The centred column every page lays its content in: 1280px at most.
function Container({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-page px-page", className)} {...props} />
}

// A band of a page, with its content already in a Container. Sections only
// carry top spacing: the footer brings its own margin.
function Section({
  className,
  children,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section className="pt-12 md:pt-16" {...props}>
      <Container className={className}>{children}</Container>
    </section>
  )
}

export { Container, Section }
