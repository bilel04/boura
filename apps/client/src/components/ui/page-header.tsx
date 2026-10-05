import * as React from "react"
import { Sparkles } from "lucide-react"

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
    <div className={cn("mb-12 text-center animate-fade-in", className)}>
      <div className="inline-flex items-center gap-2 mb-4">
        <Sparkles aria-hidden className="w-6 h-6 text-gold animate-pulse" />
        <h1
          className={cn(
            "text-4xl md:text-5xl font-bold bg-linear-to-r from-brand to-brand-dark bg-clip-text text-transparent font-heading",
            titleClassName
          )}
        >
          {title}
        </h1>
        <Sparkles aria-hidden className="w-6 h-6 text-gold animate-pulse" />
      </div>
      {children && (
        <p className={cn("text-lg text-gray-600 max-w-2xl mx-auto", subtitleClassName)}>
          {children}
        </p>
      )}
    </div>
  )
}

// The brand-coloured banner that opens the legal and announcement pages. It
// runs under the fixed header, hence its own top padding.
function PageBanner({
  title,
  eyebrow,
  lead,
  children,
}: {
  title: string
  eyebrow?: React.ReactNode
  lead?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="pt-36 pb-16 px-6 text-center bg-brand-gradient">
      {eyebrow && <p className="text-white/70 text-sm mb-3">{eyebrow}</p>}
      <h1 className="text-4xl md:text-5xl font-bold text-white font-heading">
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
