"use client";

import {
  CircleCheck,
  ClockAlert,
  CloudOff,
  Download,
  FileDown,
  Loader2,
  RefreshCw,
  Unlink,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ApiError, apiClient } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/** `expired` : le lien ne sert plus. `failed` : on peut réessayer avec le même. */
type State = "ready" | "loading" | "done" | "expired" | "failed" | "network";

type View = {
  icon: LucideIcon;
  tone?: "error";
  spin?: boolean;
  title: string;
  text?: ReactNode;
  action?: ReactNode;
  tip?: ReactNode;
};

const email = <span className="whitespace-nowrap">e-mail</span>;
const KEEP_OPEN = <>Gardez l’{email} ouvert : si vous rechargez cette page, il faudra rouvrir son lien.</>;

/** Un état : une icône, un titre, au plus une action, et un conseil sous un trait. */
function Panel({ icon: Icon, tone, spin, title, text, action, tip }: Readonly<View>) {
  return (
    <div className="space-y-4 text-center" role={tone ? "alert" : "status"}>
      <span
        className={cn(
          "mx-auto flex size-14 items-center justify-center rounded-full",
          tone ? "bg-soft text-rose" : "bg-brand/10 text-brand-dark",
        )}
      >
        <Icon aria-hidden className={cn("size-6", spin && "animate-spin motion-reduce:animate-none")} />
      </span>
      <h2 className="font-heading text-2xl font-semibold text-brand-dark">{title}</h2>
      {text && <p className="text-muted-foreground">{text}</p>}
      {action}
      {tip && <p className="border-t border-border pt-4 text-sm text-subtle">{tip}</p>}
    </div>
  );
}

const newLink = (
  <Button asChild className="min-h-12 w-full sm:w-auto">
    <Link href="/politique-de-confidentialite#export">Recevoir un nouveau lien</Link>
  </Button>
);

export function DataExportDownload() {
  const [token, setToken] = useState<string | null>();
  const [state, setState] = useState<State>("ready");

  // Le jeton arrive dans le fragment (#token=…) : lu côté client uniquement,
  // puis retiré de la barre d'adresse.
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    setToken((current) => current ?? value);
    if (value) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const handleDownload = async () => {
    // Le bouton reste en place pendant la préparation : un second clic ne compte pas
    if (state === "loading") return;
    setState("loading");
    try {
      const response = await apiClient.post("/gdpr/export", { token });

      const blob = new Blob([JSON.stringify(response.data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mes-donnees-boura.json";
      a.click();
      URL.revokeObjectURL(url);

      setState("done");
    } catch (error) {
      const status = error instanceof ApiError ? error.statusCode : undefined;
      setState(status === 400 || status === 401 ? "expired" : status === 0 ? "network" : "failed");
    }
  };

  return <Panel {...view()} />;

  function view(): View {
    if (token === undefined) return { icon: Loader2, spin: true, title: "Chargement…" };

    // Page rouverte ou rechargée : le jeton, retiré de l'adresse, n'est gardé nulle part
    if (!token) {
      return {
        icon: Unlink,
        tone: "error",
        title: "Lien incomplet",
        text: (
          <>
            Cette page a été ouverte ou rechargée sans son lien. Rouvrez le lien reçu par {email}, valable 30
            minutes. Vous ne le trouvez plus ? Demandez-en un autre.
          </>
        ),
        action: newLink,
      };
    }

    if (state === "expired") {
      return {
        icon: ClockAlert,
        tone: "error",
        title: "Ce lien ne fonctionne plus",
        text: <>Utilisez le dernier lien reçu par {email}, ou demandez-en un nouveau.</>,
        action: newLink,
        tip: "Chaque lien est valable 30 minutes.",
      };
    }

    const button = (label: string, Icon: LucideIcon, variant: "primary" | "secondary" = "primary") => (
      <Button
        type="button"
        variant={variant}
        className="min-h-12 w-full aria-disabled:cursor-wait aria-disabled:opacity-60 sm:w-auto"
        aria-disabled={state === "loading" || undefined}
        onClick={handleDownload}
      >
        {state === "loading" ? (
          <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
        ) : (
          <Icon aria-hidden className="size-4" />
        )}
        {label}
      </Button>
    );

    if (state === "done") {
      return {
        icon: CircleCheck,
        title: "Fichier téléchargé",
        text: "mes-donnees-boura.json est dans vos téléchargements.",
        action: button("Télécharger à nouveau", Download, "secondary"),
      };
    }

    if (state === "network" || state === "failed") {
      const network = state === "network";
      return {
        icon: network ? WifiOff : CloudOff,
        tone: "error",
        title: "Le téléchargement a échoué",
        text: network ? "Vérifiez votre connexion." : "Réessayez dans quelques minutes.",
        action: button("Réessayer", RefreshCw),
        tip: network ? "Votre lien est toujours dans cette page : ne la rechargez pas." : KEEP_OPEN,
      };
    }

    return {
      icon: state === "loading" ? Loader2 : FileDown,
      spin: state === "loading",
      title: "Votre export est prêt",
      text:
        state === "loading" ? (
          "Préparation du fichier…"
        ) : (
          <>Les commandes liées à votre adresse {email}, dans un fichier JSON.</>
        ),
      action: button("Télécharger mes données", Download),
      tip: KEEP_OPEN,
    };
  }
}
