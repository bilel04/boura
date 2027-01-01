"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

interface Props extends Omit<ComponentProps<"input">, "id" | "type" | "autoComplete" | "aria-describedby"> {
  id: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  registration?: UseFormRegisterReturn;
  error?: string;
  hint?: string;
  /** Identifiants d'autres textes qui décrivent le champ. */
  describedBy?: string;
  /** Sous le champ, après l'erreur. */
  children?: ReactNode;
}

export function PasswordField({
  id,
  label,
  autoComplete,
  registration,
  error,
  hint,
  describedBy,
  children,
  ...input
}: Props) {
  const [visible, setVisible] = useState(false);
  const described = [hint && `${id}-hint`, error && `${id}-error`, describedBy]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="grid gap-1">
      <label className="text-sm font-semibold" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={described || undefined}
          className="h-12 rounded-xl border-herbier-field bg-card pr-12"
          {...input}
          {...registration}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`${visible ? "Masquer" : "Afficher"} · ${label}`}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
          className="absolute top-0.5 right-0.5 size-11 rounded-lg text-primary"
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
      {children}
    </div>
  );
}
