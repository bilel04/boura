import * as React from "react"

import { cn } from "@/lib/utils"

const SHELL_TONES = {
  gradient: "bg-linear-to-b from-gray-50 to-white",
  muted: "bg-gray-50",
}

// Wraps a page that starts below the fixed header. The offset lives here and
// nowhere else (--spacing-header in globals.css). Pages that open on a banner
// running under the header use PageBanner instead.
function PageShell({
  tone = "gradient",
  className,
  ...props
}: React.ComponentProps<"div"> & { tone?: keyof typeof SHELL_TONES }) {
  return (
    <div
      className={cn("min-h-screen mt-header", SHELL_TONES[tone], className)}
      {...props}
    />
  )
}

export { PageShell }
