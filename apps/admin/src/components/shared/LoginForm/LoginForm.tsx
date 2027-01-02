"use client";

import { FieldError } from "@/components/shared/FieldError";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/axios";
import { formatInstantHour } from "@/lib/format";
import { homeFor } from "@/lib/home";
import { currentUserKey } from "@/lib/session";
import { loginSchema } from "@/schemas/auth.schema";
import { login } from "@/services/account";
import type { LoginDto } from "@/schemas/auth.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { CloudOff, LoaderCircle, LockKeyhole, TriangleAlert, WifiOff, type LucideIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { PasswordField } from "../PasswordField";

// Rouge : une saisie à corriger. Ocre : rien à corriger
interface Failure {
  tone: "red" | "ochre";
  icon: LucideIcon;
  title: string;
  text: string;
}

/**
 * Ce qu'on dit d'un échec. Jamais le message de l'API après un refus : il dirait
 * qu'un compte existe.
 */
function describe(failure: unknown): Failure {
  const status = failure instanceof ApiError ? failure.statusCode : undefined;
  if (status === 400 || status === 401) {
    return {
      tone: "red",
      icon: TriangleAlert,
      title: "E-mail ou mot de passe incorrect.",
      text: "Vérifiez les deux, puis réessayez. Mot de passe oublié ? Une administratrice peut vous en donner un nouveau.",
    };
  }
  if (status === 429) {
    // `Retry-After` n'est pas lisible depuis une autre origine : les minutes sont dans le message
    const minutes = Number(/(\d+)\s*minute/.exec((failure as ApiError).message)?.[1]);
    return {
      tone: "ochre",
      icon: LockKeyhole,
      title: "Trop de tentatives.",
      text: minutes
        ? `Réessayez à partir de ${formatInstantHour(new Date(Date.now() + minutes * 60_000).toISOString())}. D’ici là, même le bon mot de passe est refusé.`
        : "Réessayez dans 15 minutes.",
    };
  }
  if (status === 0 && !navigator.onLine) {
    return { tone: "ochre", icon: WifiOff, title: "Vous êtes hors ligne.", text: "Vérifiez votre connexion puis réessayez." };
  }
  return {
    tone: "ochre",
    icon: CloudOff,
    title: "Le service est momentanément indisponible.",
    text: "Votre mot de passe n’est pas en cause. Réessayez dans quelques minutes.",
  };
}

export function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<Failure | null>(null);
  // Pas `isSubmitting` : un second clic le remettrait à faux pendant le premier envoi
  const [sending, setSending] = useState(false);
  const locked = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => heading.current?.focus(), []);

  async function submit(values: LoginDto) {
    if (locked.current) return;
    locked.current = true;
    setSending(true);
    setFailure(null);
    try {
      const user = await login(values);
      queryClient.setQueryData(currentUserKey, user);
      router.replace(user.mustChangePassword ? "/change-password" : homeFor(user.role));
    } catch (error) {
      const next = describe(error);
      setFailure(next);
      if (next.tone === "red") setFocus("password");
    } finally {
      locked.current = false;
      setSending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    if (locked.current) return event.preventDefault();
    void handleSubmit(submit)(event);
  }

  return (
    <>
      <header className="space-y-1">
        <h1 ref={heading} tabIndex={-1} className="font-heading text-[2rem] text-primary outline-none lg:text-4xl">
          Connexion
        </h1>
        <p className="text-sm text-muted-foreground">
          Administration de la boutique
        </p>
      </header>
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        {failure && (
          <Notice tone={failure.tone} icon={failure.icon} role="alert">
            <span className="block font-semibold">{failure.title}</span>
            <span className="block font-normal">{failure.text}</span>
          </Notice>
        )}
        <fieldset className="grid gap-4">
          <legend className="sr-only">Identifiants</legend>
          <div className="grid gap-1">
            <label className="text-sm font-semibold" htmlFor="email">
              E-mail
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              readOnly={sending}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
              className="h-12 rounded-xl border-herbier-field bg-card"
              {...register("email")}
            />
            {errors.email && (
              <FieldError id="email-error">
                {errors.email.message}
              </FieldError>
            )}
          </div>
          <PasswordField
            id="password"
            label="Mot de passe"
            autoComplete="current-password"
            readOnly={sending}
            registration={register("password")}
            error={errors.password?.message}
          />
        </fieldset>
        {/* Pas `disabled` : le focus resterait sans place pendant l'envoi */}
        <Button
          type="submit"
          aria-disabled={sending}
          className="min-h-12 rounded-full text-base font-semibold aria-disabled:cursor-default aria-disabled:opacity-80"
        >
          {sending && (
            <LoaderCircle
              aria-hidden
              className="size-4 motion-safe:animate-spin"
            />
          )}
          {sending ? "Connexion en cours…" : "Se connecter"}
        </Button>
      </form>
    </>
  );
}
