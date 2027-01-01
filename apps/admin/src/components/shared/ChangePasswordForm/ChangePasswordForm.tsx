"use client";

import { FieldError } from "@/components/shared/FieldError";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/axios";
import { homeFor, homeLabelFor } from "@/lib/home";
import { currentUserKey, fetchCurrentUser, useCurrentUser, type CurrentUser } from "@/lib/session";
import { changePasswordSchema, PASSWORD_RULES } from "@/schemas/auth.schema";
import type { ChangePasswordInput } from "@/schemas/auth.schema";
import { changePassword, logout } from "@/services/account";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, CircleHelp, LoaderCircle, LockKeyhole, LogOut, TriangleAlert, type LucideIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { PasswordField } from "../PasswordField";
import { PasswordCriteria } from "./PasswordCriteria";

const CURRENT_REFUSED = "Mot de passe actuel incorrect";

// Ce que l'écran montre après un envoi
type Step =
  | { name: "form" }
  | { name: "unknown"; stillSilent?: boolean }
  | { name: "closed" }
  | { name: "saved"; opening: string }
  /** Changé, mais la session n'a pas pu être relue. */
  | { name: "stale"; failedAgain?: boolean; signedOut?: boolean };

interface Banner {
  icon: LucideIcon;
  text: string;
}

const SUBTITLES: Record<Exclude<Step["name"], "form">, string> = {
  unknown: "Une vérification est nécessaire.",
  closed: "Reconnectez-vous.",
  saved: "C’est fait.",
  stale: "C’est fait.",
};

const button = "min-h-12 rounded-full aria-disabled:cursor-default aria-disabled:opacity-80";

export function ChangePasswordForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  // Figé à l'arrivée : après le changement, le compte ne le dit plus
  const [forced] = useState(() => user?.mustChangePassword !== false);
  const [step, setStep] = useState<Step>({ name: "form" });
  const [banner, setBanner] = useState<Banner>();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const locked = useRef(false);
  // Un envoi resté sans réponse a pu aboutir depuis, quoi que dise la session
  const unconfirmed = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    control,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });
  const [current, next, confirmation] = useWatch({ control, name: ["currentPassword", "newPassword", "confirmPassword"] });

  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    if (step.name !== "form") result.current?.focus();
  }, [step.name]);

  function open(account: CurrentUser) {
    queryClient.setQueryData(currentUserKey, account);
    setStep({ name: "saved", opening: homeLabelFor(account.role) });
    router.replace(homeFor(account.role));
  }

  /** Relit la session après un changement certain ; rien n'est renvoyé. */
  async function resume() {
    setChecking(true);
    try {
      const account = await fetchCurrentUser();
      if (account?.mustChangePassword === false) open(account);
      else setStep({ name: "stale", signedOut: account === null });
    } catch {
      setStep((previous) => ({ name: "stale", failedAgain: previous.name === "stale" }));
    } finally {
      setChecking(false);
    }
  }

  /** Après un envoi sans réponse : la session dit si le mot de passe a changé. */
  async function verify() {
    if (checking) return;
    setChecking(true);
    try {
      const account = await fetchCurrentUser();
      // Un changement ferme l'ancienne session : la garder sans rien de neuf, c'est qu'il n'a pas eu lieu
      if (!account) setStep({ name: "closed" });
      else if (forced && !account.mustChangePassword) {
        reset();
        open(account);
      } else {
        setBanner({
          icon: TriangleAlert,
          text: "Rien ne confirme que votre mot de passe a changé. Envoyez à nouveau : si le mot de passe actuel est refusé, c’est que le nouveau est déjà en place.",
        });
        setStep({ name: "form" });
      }
    } catch {
      setStep({ name: "unknown", stillSilent: true });
    } finally {
      setChecking(false);
    }
  }

  async function submit({ currentPassword, newPassword }: ChangePasswordInput) {
    if (locked.current) return;
    locked.current = true;
    setSending(true);
    setBanner(undefined);
    try {
      await changePassword({ currentPassword, newPassword });
      reset();
      await resume();
    } catch (err) {
      const status = err instanceof ApiError ? err.statusCode : 0;
      const message = err instanceof ApiError ? err.message : "";
      if (status === 400 && message === CURRENT_REFUSED) {
        setError("currentPassword", {
          message: unconfirmed.current
            ? "Mot de passe actuel refusé : le nouveau est sans doute déjà en place. Reconnectez-vous avec le nouveau."
            : forced
            ? "Ce n’est pas le mot de passe actuel. Reprenez celui reçu par e-mail ou de vive voix."
            : "Ce n’est pas le mot de passe actuel.",
        });
        setFocus("currentPassword");
      } else if (status === 400) {
        setError("newPassword", { message });
        setFocus("newPassword");
      } else if (status === 429) {
        setBanner({ icon: LockKeyhole, text: "Trop d’essais. Votre mot de passe n’a pas changé. Réessayez dans 15 minutes." });
      } else if (status === 0 || status >= 500) {
        unconfirmed.current = true;
        setStep({ name: "unknown" });
      } else {
        setBanner({ icon: TriangleAlert, text: "Le mot de passe n’a pas pu être mis à jour. Réessayez." });
      }
    } finally {
      locked.current = false;
      setSending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    if (locked.current) return event.preventDefault();
    void handleSubmit(submit)(event);
  }

  const incomplete = !!next && !PASSWORD_RULES.every((rule) => rule.test(next));
  const newError = errors.newPassword && (incomplete ? "Il manque encore des critères ci-dessous." : errors.newPassword.message);
  const matches = !!confirmation && confirmation === next;

  return (
    <>
      <header className="space-y-1">
        <h1 ref={heading} tabIndex={-1} className="font-heading text-2xl text-primary outline-none lg:text-[2rem]">
          Nouveau mot de passe
        </h1>
        <p className="text-sm text-muted-foreground">
          {step.name !== "form"
            ? SUBTITLES[step.name]
            : forced
              ? "Votre mot de passe est provisoire. Choisissez le vôtre pour continuer."
              : "Choisissez un nouveau mot de passe."}
        </p>
      </header>

      {step.name !== "form" && (
        <div ref={result} tabIndex={-1} className="grid gap-3 text-sm outline-none">
          {step.name === "unknown" && (
            <>
              <Notice tone="ochre" icon={CircleHelp} role="alert">
                <span className="block font-semibold">Nous ne savons pas si votre mot de passe a changé.</span>
                <span className="block font-normal">
                  {step.stillSilent ? "Toujours pas de réponse. Vérifiez à nouveau dans un instant." : "L’envoi est resté sans réponse. Vérifiez avant de recommencer."}
                </span>
              </Notice>
              <p className="font-semibold">Selon le résultat</p>
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Il a changé : vous continuez, ou vous vous reconnectez avec le nouveau.</li>
                <li>Il n’a pas changé : votre saisie est gardée, vous l’envoyez à nouveau.</li>
              </ul>
              <Button type="button" aria-disabled={checking} className={button} onClick={() => void verify()}>
                {checking ? "Vérification…" : "Vérifier"}
              </Button>
            </>
          )}
          {step.name === "closed" && (
            <>
              <Notice tone="ochre" icon={LogOut} role="alert">
                <span className="block font-semibold">Votre session est fermée.</span>
                <span className="block font-normal">
                  Votre mot de passe a sans doute changé : connectez-vous avec le nouveau. S’il est refusé, essayez l’ancien.
                </span>
              </Notice>
              <Button type="button" className={button} onClick={() => void logout()}>Se connecter</Button>
            </>
          )}
          {step.name === "saved" && (
            <Notice tone="teal" icon={CircleCheck}>
              <span className="block font-semibold">Mot de passe enregistré.</span>
              <span className="block font-normal">Ouverture : {step.opening}…</span>
            </Notice>
          )}
          {step.name === "stale" && (
            <>
              <Notice tone="teal">
                <span className="block font-semibold">Votre mot de passe a changé.</span>
                <span className="block font-normal">Utilisez le nouveau dès maintenant. L’ancien ne marche plus.</span>
              </Notice>
              <p>Il reste à rouvrir votre espace : la session n’a pas pu être actualisée.</p>
              {step.failedAgain && <FieldError>Toujours pas de réponse. Votre mot de passe reste bien changé.</FieldError>}
              {!step.signedOut && (
                <Button type="button" aria-disabled={checking} className={button} onClick={() => { if (!checking) void resume(); }}>
                  {checking ? "Vérification de la session…" : "Continuer"}
                </Button>
              )}
              <Button type="button" variant="outline" className={button} onClick={() => void logout()}>
                Se reconnecter
              </Button>
            </>
          )}
        </div>
      )}

      {/* Masqué et non retiré : la saisie reste tant qu'on ne sait pas */}
      <form onSubmit={onSubmit} noValidate className={step.name === "form" ? "grid gap-3" : "hidden"}>
        {banner && (
          <Notice tone="ochre" icon={banner.icon} role="alert">{banner.text}</Notice>
        )}
        <fieldset className="grid gap-3">
          <legend className="sr-only">Changement de mot de passe</legend>
          <PasswordField
            id="currentPassword"
            label="Mot de passe actuel"
            autoComplete="current-password"
            readOnly={sending}
            registration={register("currentPassword")}
            hint={forced ? "Celui reçu par e-mail ou de vive voix." : undefined}
            error={errors.currentPassword?.message}
          />
          <PasswordField
            id="newPassword"
            label="Nouveau mot de passe"
            autoComplete="new-password"
            readOnly={sending}
            registration={register("newPassword")}
            describedBy="password-criteria"
            error={newError}
          >
            <PasswordCriteria id="password-criteria" current={current} value={next} />
          </PasswordField>
          <PasswordField
            id="confirmPassword"
            label="Confirmer le nouveau mot de passe"
            autoComplete="new-password"
            readOnly={sending}
            registration={register("confirmPassword")}
            describedBy={confirmation && !errors.confirmPassword ? "password-match" : undefined}
            error={errors.confirmPassword?.message}
          >
            {confirmation && !errors.confirmPassword && (
              <p id="password-match" className={`flex items-center gap-1.5 text-xs ${matches ? "text-primary" : "text-muted-foreground"}`}>
                {matches && <CircleCheck aria-hidden className="size-3.5 shrink-0" />}
                {matches ? "Les deux mots de passe sont identiques." : "Pas encore identique au nouveau mot de passe."}
              </p>
            )}
          </PasswordField>
        </fieldset>
        <Button type="submit" aria-disabled={sending} className={button}>
          {sending && (
            <LoaderCircle
              aria-hidden
              className="size-4 motion-safe:animate-spin"
            />
          )}
          {sending ? "Enregistrement en cours…" : "Enregistrer et continuer"}
        </Button>
        {!forced && user && (
          <Link href={homeFor(user.role)} className="flex min-h-11 items-center justify-center text-sm font-semibold text-primary underline">
            Revenir sans changer
          </Link>
        )}
      </form>
    </>
  );
}
