import * as React from "react"

import { cn } from "@/lib/utils"

// The centred column every page lays its content in: 1280px at most.
function Container({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-page px-page", className)} {...props} />
}

const SECTION_TONES = {
  plain: "",
  muted: "bg-soft",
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
