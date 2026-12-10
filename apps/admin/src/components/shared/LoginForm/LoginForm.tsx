"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LOGIN_ERRORS, loginSchema } from "@/schemas/auth.schema";
import type { LoginDto } from "@/schemas/auth.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { PasswordField } from "../PasswordField";

function loginError(code?: string) {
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
  const [error, setError] = useState("");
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
    setError("");
    try {
      const result = await signIn("credentials", {
        ...values,
        redirect: false,
      });
      if (!result?.ok || result.error) {
        setError(loginError(result?.error ?? LOGIN_ERRORS.unavailable));
        return;
      }
      const session = await getSession();
      if (!session?.user) {
        setError(loginError(LOGIN_ERRORS.unavailable));
        return;
      }
      router.replace(
        session.user.mustChangePassword ? "/change-password" : "/dashboard",
      );
    } catch {
      setError(loginError(LOGIN_ERRORS.unavailable));
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
      <header className="space-y-1">
        <h1 className="font-heading text-3xl text-primary">Connexion</h1>
        <p className="text-sm text-muted-foreground">
          Administration de la boutique
        </p>
      </header>
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
        <fieldset disabled={isSubmitting} className="grid gap-4">
          <legend className="sr-only">Identifiants</legend>
          <div className="grid gap-2">
            <label className="text-sm font-medium" htmlFor="email">
              E-mail
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
              className="min-h-11 border-herbier-field"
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
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="min-h-11 rounded-full"
        >
          {isSubmitting ? "Connexion en cours…" : "Se connecter"}
        </Button>
      </form>
    </>
  );
}
