import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full max-w-full text-center transition-all duration-200 outline-none select-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand text-white hover:bg-brand-dark",
        secondary:
          "border-[1.5px] border-brand-dark text-brand-dark hover:bg-brand-dark hover:text-white",
        ghost: "text-foreground hover:bg-soft",
        link: "text-brand-dark hover:text-brand",
      },
      size: {
        sm: "min-h-10 py-1.5 gap-1.5 px-4 text-sm font-medium [&_svg:not([class*='size-'])]:size-4",
        md: "min-h-12 py-2 gap-2.5 px-6 text-[15px] font-semibold [&_svg:not([class*='size-'])]:size-5",
        lg: "min-h-14 py-2 gap-2.5 px-7 font-semibold [&_svg:not([class*='size-'])]:size-5",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

function Button({
  className,
  variant = "primary",
  size = "md",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
