"use client";

import { Download, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ApiError, apiClient } from "@/lib/api/client";

/** `expired` : le lien ne sert plus. `failed` : on peut réessayer avec le même. */
type State = "ready" | "loading" | "done" | "expired" | "failed" | "network";

function Panel({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <div className="space-y-4 text-center" role="status">
      <h2 className="font-heading text-2xl font-semibold text-brand-dark">{title}</h2>
      {children}
    </div>
  );
}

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

  if (token === undefined) return <p role="status">Chargement…</p>;

  if (!token || state === "expired") {
    return (
      <Panel title="Ce lien ne fonctionne plus">
        <p className="text-gray-700">Utilisez le dernier lien reçu par e-mail, ou demandez-en un nouveau.</p>
        <Button asChild className="min-h-11">
          <Link href="/politique-de-confidentialite#export">Recevoir un nouveau lien</Link>
        </Button>
      </Panel>
    );
  }

  if (state === "done") {
    return (
      <Panel title="Fichier téléchargé">
        <p className="text-gray-700">mes-donnees-boura.json est dans vos téléchargements.</p>
        <Button type="button" variant="secondary" className="min-h-11" onClick={handleDownload}>
          Télécharger à nouveau
        </Button>
      </Panel>
    );
  }

  const error = {
    network: "Le téléchargement a échoué. Vérifiez votre connexion.",
    failed: "Le téléchargement a échoué. Réessayez dans quelques minutes.",
  }[state as "network" | "failed"];

  return (
    <div className="space-y-4 text-center">
      <h2 className="font-heading text-2xl font-semibold text-brand-dark">Votre export est prêt</h2>
      {error ? (
        <p role="alert" className="text-red-700">{error}</p>
      ) : (
        <p className="text-gray-700">
          {state === "loading" ? (
            <span role="status">Préparation du fichier…</span>
          ) : (
            "Les commandes liées à votre adresse e-mail, dans un fichier JSON."
          )}
        </p>
      )}
      <Button type="button" className="min-h-11" disabled={state === "loading"} onClick={handleDownload}>
        {state === "loading" ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          <Download aria-hidden className="size-4" />
        )}
        {error ? "Réessayer" : "Télécharger mes données"}
      </Button>
    </div>
  );
}
