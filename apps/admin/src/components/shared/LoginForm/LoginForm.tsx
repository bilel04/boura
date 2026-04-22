"use client";

import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { loginSchema, type LoginDto } from "@/schemas/auth.schema";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowBigRight,
  Loader,
  CircleAlert,
  ShieldX,
  Timer,
} from "lucide-react";

const MAX_ATTEMPTS = 5;
// Progressive cooldown in seconds: 1st fail = 0s, 2nd = 3s, 3rd = 6s, 4th = 10s, 5th = locked
const COOLDOWNS = [0, 3, 6, 10];

function ButtonContent({
  isSubmitting,
  isLocked,
  cooldown,
}: Readonly<{ isSubmitting: boolean; isLocked: boolean; cooldown: number }>) {
  if (isSubmitting) return <><Loader className="w-4 h-4 animate-spin" />Connexion...</>;
  if (isLocked) return <><ShieldX className="w-4 h-4" />Compte verrouillé</>;
  if (cooldown > 0) return <><Timer className="w-4 h-4" />Réessayer dans {cooldown}s</>;
  return <><span style={{ fontVariantCaps: "small-caps" }}>Se connecter</span><ArrowBigRight className="w-4 h-4" /></>;
}

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: true },
  });

  const watchedEmail = watch("email");

  // Reset everything when the user changes the email field
  useEffect(() => {
    setFailedAttempts(0);
    setIsLocked(false);
    setServerError(null);
    setCooldown(0);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
  }, [watchedEmail]);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => { if (cooldownRef.current) clearInterval(cooldownRef.current); };
  }, []);

  const startCooldown = (seconds: number) => {
    if (seconds <= 0) return;
    setCooldown(seconds);
    cooldownRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(cooldownRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const onSubmit = async (data: LoginDto) => {
    if (isLocked || cooldown > 0) return;
    setServerError(null);

    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        const message = result.error;
        const isRateLimited = message.toLowerCase().includes("trop de requêtes");
        const isAccountLocked = message.toLowerCase().includes("verrouillé");

        if (isAccountLocked || isRateLimited) {
          setIsLocked(true);
          setServerError(message);
          return;
        }

        const next = failedAttempts + 1;
        setFailedAttempts(next);

        const remaining = MAX_ATTEMPTS - next;
        if (remaining <= 0) {
          setIsLocked(true);
          setServerError("Compte temporairement verrouillé. Réessayez dans 15 minutes.");
        } else {
          startCooldown(COOLDOWNS[next] ?? 0);
          setServerError(
            remaining === 1
              ? "Email ou mot de passe incorrect. Attention : plus qu'une seule tentative avant verrouillage."
              : `Email ou mot de passe incorrect. Il vous reste ${remaining} tentatives.`
          );
        }
        return;
      }

      router.push("/dashboard");
    } catch {
      setServerError("Une erreur est survenue. Veuillez réessayer.");
    }
  };

  const isDisabled = isSubmitting || isLocked || cooldown > 0;

  return (
    <div
      className="bg-surface-container-lowest border border-outline-variant border-outline-[#c0c9bf] p-5 sm:p-7 md:p-10 rounded-xl shadow-sm w-full max-w-md animate-fade-in-up transition-all"
      style={{ background: "var(--secondary)" }}
    >
      {/* Branding Header */}
      <div className="flex flex-col items-center mb-8">
        <img src="/logo.svg" alt="Boura" width={150} height={45} />
        <h1
          className="text-2xl font-bold tracking-tight text-primary font-headline"
          style={{ fontVariantCaps: "small-caps", fontFamily: "var(--font-playfair)" }}
        >
          Boura By Cha
        </h1>
        <p className="text-on-surface-variant text-sm mt-1">
          Fleuriste #1 en Tunisie
        </p>
      </div>

      {/* Error banner */}
      {serverError && (
        <div
          className={`mb-5 px-4 py-3 rounded-lg text-sm flex items-start gap-2 ${
            isLocked
              ? "bg-error text-on-error"
              : "bg-error-container text-on-error-container"
          }`}
        >
          {isLocked ? (
            <ShieldX className="w-4 h-4 mt-0.5 shrink-0" />
          ) : (
            <CircleAlert className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          <span>{serverError}</span>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Email */}
        <div className="space-y-2">
          <label
            htmlFor="email"
            className="text-sm font-medium text-on-surface flex items-center gap-2"
          >
            <Mail className="w-4 h-4" />
            Adresse email
          </label>
          <input
            id="email"
            type="email"
            placeholder="nom@entreprise.com"
            autoComplete="email"
            {...register("email")}
            suppressHydrationWarning
            className={`w-full px-4 py-3 bg-surface-container rounded-lg border focus:outline-none focus:ring-1 transition-all text-on-surface placeholder:text-outline text-sm ${
              errors.email
                ? "border-error focus:border-error focus:ring-error"
                : "border-transparent focus:border-primary focus:ring-primary"
            }`}
          />
          {errors.email && (
            <p className="text-error text-xs mt-1 flex items-center gap-1">
              <CircleAlert className="w-5 h-5" />
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label
              htmlFor="password"
              className="text-sm font-medium text-on-surface flex items-center gap-2"
            >
              <Lock className="w-4 h-4" />
              Mot de passe
            </label>
            <a
              href="/forgot-password"
              className="text-xs font-semibold text-primary hover:text-surface-tint transition-colors"
            >
              Mot de passe oublié ?
            </a>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              autoComplete="current-password"
              disabled={isLocked}
              {...register("password")}
              suppressHydrationWarning
              className={`w-full px-4 py-3 pr-11 bg-surface-container rounded-lg border focus:outline-none focus:ring-1 transition-all text-on-surface text-sm disabled:opacity-50 disabled:cursor-not-allowed ${
                errors.password
                  ? "border-error focus:border-error focus:ring-error"
                  : "border-transparent focus:border-primary focus:ring-primary"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface-variant transition-colors"
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-error text-xs mt-1 flex items-center gap-1">
              <CircleAlert className="w-5 h-5" />
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Remember me */}
        <div className="flex items-center gap-3 py-1">
          <input
            id="rememberMe"
            type="checkbox"
            {...register("rememberMe")}
            className="w-4 h-4 text-primary bg-surface border-outline rounded focus:ring-primary"
          />
          <label htmlFor="rememberMe" className="text-sm text-on-surface-variant">
            Rester connecté
          </label>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isDisabled}
          className="w-full bg-primary-container text-on-primary-container font-semibold py-3.5 rounded-lg hover:cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <ButtonContent isSubmitting={isSubmitting} isLocked={isLocked} cooldown={cooldown} />
        </button>
      </form>
    </div>
  );
}
