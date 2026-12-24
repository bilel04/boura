"use client";

import { Button } from "@/components/ui/button";
import { type CurrentUser, useCurrentUser } from "@/lib/session";
import { homeFor } from "@/lib/home";
import { LoaderCircle } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Où envoyer ce visiteur, selon son compte ; rien s'il peut rester. */
function redirectFor(user: CurrentUser | null, pathname: string): string | null {
  const onLogin = pathname.startsWith("/login");
  const onChangePassword = pathname.startsWith("/change-password");
  if (!user) return onLogin ? null : "/login";
  if (user.mustChangePassword) return onChangePassword ? null : "/change-password";
  if (onLogin || onChangePassword) return homeFor(user.role);
  // L'API refuse tout le reste à une fleuriste et à un livreur : autant ne pas y aller
  const home = homeFor(user.role);
  return user.role === "ADMIN" || pathname === home ? null : home;
}

/**
 * Le cookie de session n'atteint pas le serveur de l'admin : la page s'oriente ici.
 * Elle ne contient aucune donnée, et l'API reste seule juge de chaque requête.
 */
export function SessionGate({ children }: { readonly children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user, isPending, isError, refetch } = useCurrentUser();
  const target = isPending || isError ? null : redirectFor(user, pathname);

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  // La connexion s'affiche sans attendre, même quand l'API tarde à répondre
  if (pathname.startsWith("/login") && !target) return children;

  if (isError) {
    return (
      <div role="alert" className="mx-auto grid max-w-sm gap-3 p-6 text-center">
        <p>Le serveur ne répond pas.</p>
        <Button type="button" className="min-h-11 rounded-full" onClick={() => refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }
  if (isPending || target) {
    return (
      <div role="status" className="grid min-h-screen w-full place-items-center">
        <LoaderCircle aria-hidden className="size-6 text-primary motion-safe:animate-spin" />
        <span className="sr-only">Chargement…</span>
      </div>
    );
  }
  return children;
}
