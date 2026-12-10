"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LOGIN_ERRORS, loginSchema } from "@/schemas/auth.schema";
import type { LoginDto } from "@/schemas/auth.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, LockKeyhole, TriangleAlert } from "lucide-react";
import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { PasswordField } from "../PasswordField";

function loginError(code: string) {
  switch (code) {
    case LOGIN_ERRORS.rateLimited:
      return "Trop de tentatives de connexion. Réessayez plus tard ou contactez un administrateur.";
    case LOGIN_ERRORS.unavailable:
      return "La connexion est momentanément indisponible. Réessayez dans un instant.";
    default:
      return "E-mail ou mot de passe incorrect.";
  }
}

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function submit(values: LoginDto) {
    if (submitting.current) return;
    submitting.current = true;
    setError(null);
    try {
      const result = await signIn("credentials", {
        ...values,
        redirect: false,
      });
      if (!result?.ok || result.error) {
        setError(result?.error ?? LOGIN_ERRORS.unavailable);
        return;
      }
      const session = await getSession();
      if (!session?.user) {
        setError(LOGIN_ERRORS.unavailable);
        return;
      }
      router.replace(
        session.user.mustChangePassword ? "/change-password" : "/dashboard",
      );
    } catch {
      setError(LOGIN_ERRORS.unavailable);
    } finally {
      submitting.current = false;
    }
  }

  const ErrorIcon =
    error === LOGIN_ERRORS.rateLimited ? LockKeyhole : TriangleAlert;

  return (
    <>
      <header className="space-y-1">
        <h1 className="font-heading text-2xl text-primary lg:text-4xl">
          Connexion
        </h1>
        <p className="hidden text-sm text-muted-foreground lg:block">
          Administration de la boutique
        </p>
      </header>
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-3">
        {error !== null && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg bg-error-container p-3 text-sm text-on-error-container"
          >
            <ErrorIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            {loginError(error)}
          </p>
        )}
        <fieldset disabled={isSubmitting} className="grid gap-3">
          <legend className="sr-only">Identifiants</legend>
          <div className="grid gap-1">
            <label className="text-sm font-medium" htmlFor="email">
              E-mail
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
              className="min-h-11 border-herbier-field bg-card"
              {...register("email")}
            />
            {errors.email && (
              <p
                id="email-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {errors.email.message}
              </p>
            )}
          </div>
          <PasswordField
            id="password"
            label="Mot de passe"
            autoComplete="current-password"
            registration={register("password")}
            error={errors.password?.message}
          />
        </fieldset>
        <Button
          type="submit"
          disabled={isSubmitting}
          className="min-h-11 rounded-full"
        >
          {isSubmitting && (
            <LoaderCircle
              aria-hidden
              className="size-4 motion-safe:animate-spin"
            />
          )}
          {isSubmitting ? "Connexion en cours…" : "Se connecter"}
        </Button>
      </form>
    </>
  );
}
