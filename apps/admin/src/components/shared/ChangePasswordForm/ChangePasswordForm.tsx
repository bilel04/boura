"use client";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/axios";
import { changePasswordSchema } from "@/schemas/auth.schema";
import type { ChangePasswordInput } from "@/schemas/auth.schema";
import { changePassword, logout } from "@/services/account";
import type { SessionTokens } from "@/services/account";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { PasswordField } from "../PasswordField";

export function ChangePasswordForm() {
  const router = useRouter();
  const { update } = useSession();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [checking, setChecking] = useState(false);
  const locked = useRef(false);
  const newTokens = useRef<SessionTokens | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function synchronize() {
    setChecking(true);
    setError("");
    try {
      if (newTokens.current) await update(newTokens.current);
      const session = await update({ verifyPasswordChange: true });
      if (session?.user.mustChangePassword === false) {
        router.replace("/dashboard");
      } else {
        setError("La session n’a pas pu être actualisée.");
      }
    } catch {
      setError("La session n’a pas pu être actualisée.");
    } finally {
      setChecking(false);
    }
  }

  async function submit({ currentPassword, newPassword }: ChangePasswordInput) {
    if (locked.current || saved) return;
    locked.current = true;
    setError("");
    try {
      newTokens.current = await changePassword({
        currentPassword,
        newPassword,
      });
      setSaved(true);
      reset();
      await synchronize();
    } catch (err) {
      setError(
        err instanceof ApiError && err.statusCode === 400
          ? err.message
          : "Le mot de passe n’a pas pu être mis à jour. Réessayez.",
      );
    } finally {
      locked.current = false;
    }
  }

  return (
    <>
      <header className="space-y-1">
        <h1 className="font-heading text-2xl text-primary lg:text-[2rem]">
          Nouveau mot de passe
        </h1>
        <p className="text-sm text-muted-foreground">
          Première connexion. Choisissez votre mot de passe pour continuer.
        </p>
      </header>
      {saved ? (
        <div className="grid gap-3">
          <p role="status" className="text-sm">
            Mot de passe enregistré.
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button
            type="button"
            disabled={checking}
            className="min-h-11 rounded-full"
            onClick={synchronize}
          >
            {checking ? "Vérification de la session…" : "Continuer"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-full"
            disabled={checking}
            onClick={() => logout("/login")}
          >
            Se reconnecter
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-3">
          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-error-container p-3 text-sm text-on-error-container"
            >
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {error}
            </p>
          )}
          <fieldset disabled={isSubmitting} className="grid gap-3">
            <legend className="sr-only">Changement de mot de passe</legend>
            <PasswordField
              id="currentPassword"
              label="Mot de passe actuel"
              autoComplete="current-password"
              registration={register("currentPassword")}
              error={errors.currentPassword?.message}
            />
            <PasswordField
              id="newPassword"
              label="Nouveau mot de passe"
              autoComplete="new-password"
              registration={register("newPassword")}
              hint="Au moins 8 caractères."
              error={errors.newPassword?.message}
            />
            <PasswordField
              id="confirmPassword"
              label="Confirmer le nouveau mot de passe"
              autoComplete="new-password"
              registration={register("confirmPassword")}
              error={errors.confirmPassword?.message}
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
            {isSubmitting
              ? "Enregistrement en cours…"
              : "Enregistrer et continuer"}
          </Button>
        </form>
      )}
    </>
  );
}
