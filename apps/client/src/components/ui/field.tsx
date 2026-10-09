import * as React from "react"

import { cn } from "@/lib/utils"

const CONTROL =
  "w-full h-12 px-3.5 bg-surface text-[15px] border-[1.5px] border-border rounded-lg outline-none transition-colors placeholder:text-subtle focus:border-brand aria-invalid:border-danger"

// A labelled form control. `htmlFor` must match the id of the control inside.
function Field({
  label,
  htmlFor,
  required = false,
  error,
  className,
  children,
}: {
  label: string
  htmlFor: string
  required?: boolean
  error?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("group", className)}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-[13px] font-medium text-muted-foreground"
      >
        {label}
        {required && " *"}
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(CONTROL, className)} {...props} />
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(CONTROL, "h-auto py-3 resize-none", className)} {...props} />
}

function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(CONTROL, className)} {...props} />
}

export { Field, Input, Textarea, Select }
