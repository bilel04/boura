"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { api } from "@/lib/api/axios";
import { Lock, Eye, EyeOff, Loader, CircleAlert, ShieldCheck } from "lucide-react";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Mot de passe actuel requis"),
    newPassword: z.string().min(8, "Minimum 8 caractères"),
    confirmPassword: z.string().min(1, "Confirmation requise"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirmPassword"],
  });

type ChangePasswordDto = z.infer<typeof changePasswordSchema>;

export function ChangePasswordForm() {
  const router = useRouter();
  const { update } = useSession();
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordDto>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (data: ChangePasswordDto) => {
    setServerError(null);
    try {
      await api.patch("/auth/change-password", {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });

      // Met à jour la session pour effacer mustChangePassword
      await update({ mustChangePassword: false });
      router.push("/dashboard");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Une erreur est survenue.";
      setServerError(message);
    }
  };

  return (
    <div
      className="bg-surface-container-lowest border border-outline-variant p-5 sm:p-7 md:p-10 rounded-xl shadow-sm w-full max-w-md animate-fade-in-up"
      style={{ background: "var(--secondary)" }}
    >
      <div className="flex flex-col items-center mb-8">
        <div className="w-14 h-14 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: "#277475" }}>
          <ShieldCheck className="w-7 h-7 text-white" />
        </div>
        <h1
          className="text-2xl font-bold tracking-tight text-primary font-headline"
          style={{ fontVariantCaps: "small-caps", fontFamily: "var(--font-playfair)" }}
        >
          Nouveau mot de passe
        </h1>
        <p className="text-on-surface-variant text-sm mt-1 text-center">
          Choisissez un mot de passe sécurisé pour continuer
        </p>
      </div>

      {serverError && (
        <div className="mb-5 px-4 py-3 rounded-lg text-sm flex items-start gap-2 bg-error-container text-on-error-container">
          <CircleAlert className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <PasswordField
          id="currentPassword"
          label="Mot de passe temporaire"
          show={showCurrent}
          onToggle={() => setShowCurrent((v) => !v)}
          register={register("currentPassword")}
          error={errors.currentPassword?.message}
          autoComplete="current-password"
        />

        <PasswordField
          id="newPassword"
          label="Nouveau mot de passe"
          show={showNew}
          onToggle={() => setShowNew((v) => !v)}
          register={register("newPassword")}
          error={errors.newPassword?.message}
          autoComplete="new-password"
        />

        <PasswordField
          id="confirmPassword"
          label="Confirmer le mot de passe"
          show={showNew}
          onToggle={() => setShowNew((v) => !v)}
          register={register("confirmPassword")}
          error={errors.confirmPassword?.message}
          autoComplete="new-password"
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-primary-container text-on-primary-container font-semibold py-3.5 rounded-lg hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <><Loader className="w-4 h-4 animate-spin" />Mise à jour...</>
          ) : (
            <><ShieldCheck className="w-4 h-4" />Confirmer</>
          )}
        </button>
      </form>
    </div>
  );
}

function PasswordField({
  id,
  label,
  show,
  onToggle,
  register,
  error,
  autoComplete,
}: {
  id: string;
  label: string;
  show: boolean;
  onToggle: () => void;
  register: object;
  error?: string;
  autoComplete?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium text-on-surface flex items-center gap-2">
        <Lock className="w-4 h-4" />
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          placeholder="••••••••"
          autoComplete={autoComplete}
          {...register}
          className={`w-full px-4 py-3 pr-11 bg-surface-container rounded-lg border focus:outline-none focus:ring-1 transition-all text-on-surface text-sm ${
            error
              ? "border-error focus:border-error focus:ring-error"
              : "border-transparent focus:border-primary focus:ring-primary"
          }`}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface-variant transition-colors"
        >
          {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>
      {error && (
        <p className="text-error text-xs mt-1 flex items-center gap-1">
          <CircleAlert className="w-4 h-4" />
          {error}
        </p>
      )}
    </div>
  );
}
