"use client";

import { LoadErrorScreen } from "@/components/shared/LoadError/LoadErrorScreen";
import { useLoadFailure } from "@/components/shared/LoadError/useLoadFailure";
import { LOGO } from "@/components/shared/LoadError/logo";
import { type CurrentUser, useCurrentUser } from "@/lib/session";
import { homeFor } from "@/lib/home";
import { LoaderCircle } from "lucide-react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Où envoyer ce visiteur, selon son compte ; rien s'il peut rester. */
function redirectFor(user: CurrentUser | null, pathname: string): string | null {
  const onLogin = pathname.startsWith("/login");
  const onChangePassword = pathname.startsWith("/change-password");
  if (!user) return onLogin ? null : "/login";
  if (user.mustChangePassword) return onChangePassword ? null : "/change-password";
  const home = homeFor(user.role);
  if (onLogin || pathname === "/") return home;
  // Un changement volontaire reste ouvert à tout compte connecté
  if (onChangePassword) return null;
  // L'API refuse tout le reste à une fleuriste et à un livreur : autant ne pas y aller
  return user.role === "ADMIN" || pathname === home ? null : home;
}

/**
 * Le cookie de session n'atteint pas le serveur de l'admin : la page s'oriente ici.
 * Elle ne contient aucune donnée, et l'API reste seule juge de chaque requête.
 */
export function SessionGate({ children }: { readonly children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const query = useCurrentUser();
  const { data: user, isPending, isError } = query;
  const failure = useLoadFailure(query);
  const target = failure || isPending || isError ? null : redirectFor(user, pathname);

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  // La connexion s'affiche sans attendre, même quand l'API tarde à répondre
  if (pathname.startsWith("/login") && !target) return children;

  if (failure) return <LoadErrorScreen {...failure} />;
  if (isPending || target) {
    return (
      <main className="grid min-h-screen w-full place-items-center">
        <div className="grid justify-items-center gap-6 px-4">
          <Image src={LOGO.src} width={LOGO.width} height={LOGO.height} alt="Boura by Cha" unoptimized className="h-14 w-auto" />
          <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
            <LoaderCircle aria-hidden className="size-5 text-primary motion-safe:animate-spin" />
            Ouverture de votre espace…
          </div>
        </div>
      </main>
    );
  }
  return children;
}
