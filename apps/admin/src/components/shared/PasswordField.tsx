"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

interface Props {
  id: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  registration: UseFormRegisterReturn;
  error?: string;
  hint?: string;
}

export function PasswordField({
  id,
  label,
  autoComplete,
  registration,
  error,
  hint,
}: Props) {
  const [visible, setVisible] = useState(false);
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="grid gap-1">
      <label className="text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className="min-h-11 border-herbier-field bg-card"
          {...registration}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`${visible ? "Masquer" : "Afficher"} · ${label}`}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
          className="size-11 rounded-lg bg-card text-primary"
        >
          {visible ? (
            <EyeOff aria-hidden className="size-4" />
          ) : (
            <Eye aria-hidden className="size-4" />
          )}
        </Button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <FieldError id={`${id}-error`}>
          {error}
        </FieldError>
      )}
    </div>
  );
}
