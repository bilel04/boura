import * as React from "react"

import { cn } from "@/lib/utils"

// The centred title that opens a page, with an optional line under it.
function PageHeader({
  title,
  children,
  className,
  titleClassName,
  subtitleClassName,
}: {
  title: string
  children?: React.ReactNode
  className?: string
  titleClassName?: string
  subtitleClassName?: string
}) {
  return (
    <div className={cn("mb-10 text-center animate-fade-in", className)}>
      <h1
        className={cn(
          "font-heading text-4xl font-semibold text-balance text-brand-dark md:text-5xl",
          titleClassName
        )}
      >
        {title}
      </h1>
      {children && (
        <p className={cn("mx-auto mt-3 max-w-2xl text-lg text-muted-foreground", subtitleClassName)}>
          {children}
        </p>
      )}
    </div>
  )
}

// The brand-coloured banner that opens the legal and announcement pages.
function PageBanner({
  title,
  eyebrow,
  lead,
  children,
  className,
}: {
  title: string
  eyebrow?: React.ReactNode
  lead?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("px-page py-14 text-center bg-brand-gradient", className)}>
      {eyebrow && <p className="text-white/70 text-sm mb-3">{eyebrow}</p>}
      <h1 className="font-heading text-4xl font-semibold text-balance text-white md:text-5xl">
        {title}
      </h1>
      {lead && (
        <p className="mt-4 text-white/80 max-w-2xl mx-auto text-lg">{lead}</p>
      )}
      {children}
    </div>
  )
}

export { PageHeader, PageBanner }
