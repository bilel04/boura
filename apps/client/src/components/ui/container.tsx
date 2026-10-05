import * as React from "react"

import { cn } from "@/lib/utils"

// The centred column every page lays its content in.
function Container({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("container mx-auto px-4", className)} {...props} />
}

const SECTION_TONES = {
  plain: "bg-white",
  muted: "bg-gray-50",
}

// A full-width band of a page, with its content already in a Container.
function Section({
  tone = "plain",
  className,
  children,
  ...props
}: React.ComponentProps<"section"> & { tone?: keyof typeof SECTION_TONES }) {
  return (
    <section
      className={cn("py-12 md:py-16", SECTION_TONES[tone], className)}
      {...props}
    >
      <Container>{children}</Container>
    </section>
  )
}

export { Container, Section }
