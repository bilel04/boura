import * as React from "react"

import { cn } from "@/lib/utils"

// Wraps the content of a page. The background is the body's; the minimum
// height keeps the footer low on a short page.
function PageShell({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("min-h-[60vh]", className)}
      {...props}
    />
  )
}

export { PageShell }
