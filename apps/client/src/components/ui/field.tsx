import * as React from "react"

import { cn } from "@/lib/utils"

const CONTROL =
  "w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent transition-all duration-300 group-hover:border-gray-400 aria-invalid:border-danger"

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
        className="block text-sm font-medium text-gray-700 mb-2"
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
  return <textarea className={cn(CONTROL, "resize-none", className)} {...props} />
}

function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(CONTROL, "bg-white", className)} {...props} />
}

export { Field, Input, Textarea, Select }
