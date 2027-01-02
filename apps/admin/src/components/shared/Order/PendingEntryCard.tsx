"use client";

import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { formatInstantHour, formatPrice } from "@/lib/format";
import { clearPendingEntry, resumeEntry, setPendingEntry, type PendingEntry } from "@/lib/pending-entry";
import { orderKeys } from "@/queries/orders";
import { ordersService } from "@/services/orders";
import { useQuery } from "@tanstack/react-query";
import { SearchX, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

const time = (value: number) => formatInstantHour(new Date(value).toISOString());

/** Ce que l'API a vraiment enregistré pour l'envoi resté sans réponse. */
export function PendingEntryCard({ entry }: { readonly entry: PendingEntry }) {
  const router = useRouter();
  const sale = entry.kind === "sale";
  const noun = sale ? "vente" : "réservation";
  const query = useQuery({
    queryKey: [...orderKeys.all, "lookup", entry.clientRequestId],
    queryFn: () => ordersService.getOrders({ clientRequestId: entry.clientRequestId, limit: 1 }),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  // Seule la commande qui porte cet identifiant compte : un nom et un montant ne prouvent rien
  const found = query.data?.data.find((order) => order.clientRequestId === entry.clientRequestId);
  // Une réponse d'avant l'envoi, sans rapport avec lui, ou pas de réponse : on ne conclut pas
  const known = !query.isError && query.fetchStatus === "idle" && query.dataUpdatedAt >= entry.sentAt && query.data?.data.length === 0;

  // Enregistrée : la saisie gardée en fenêtre n'a plus lieu d'être
  const saved = Boolean(found);
  useEffect(() => {
    if (saved && !entry.saved) setPendingEntry({ ...entry, saved: true });
  }, [saved, entry]);

  function openFound(id: string) {
    clearPendingEntry(entry.kind);
    router.push(`/orders/${id}`);
  }

  return (
    <section aria-labelledby="pending-entry" className="space-y-3 rounded-2xl border border-warning-ink bg-card p-4">
      <h2 id="pending-entry" className="font-heading text-xl text-primary">
        {sale ? "Vente à retrouver" : "Réservation à retrouver"}
      </h2>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Fact term="Client">{entry.name}</Fact>
        <Fact term="Téléphone">{entry.phone}</Fact>
        {entry.total !== null && <Fact term="Total">{formatPrice(entry.total)}</Fact>}
        <Fact term="Envoyée à">{time(entry.sentAt)}</Fact>
      </dl>
      {found ? (
        <Notice tone="teal">
          <p>Cette {noun} est bien enregistrée, une seule fois. Ne la ressaisissez pas.</p>
          <p className="break-words">{found.orderNumber}</p>
          {entry.deposit && <p>Vérifiez l’acompte dans la fiche avant tout encaissement.</p>}
          <Button type="button" className="mt-2 min-h-11 rounded-full" onClick={() => openFound(found.id)}>
            Ouvrir la {noun}
          </Button>
        </Notice>
      ) : known ? (
        <Notice tone="ochre" icon={SearchX}>
          <p>Aucune {noun} enregistrée pour cet envoi, vérification faite à {time(query.dataUpdatedAt)}.</p>
          <Button type="button" className="mt-2 min-h-11 rounded-full" onClick={() => resumeEntry(entry.kind)}>
            Reprendre la saisie
          </Button>
        </Notice>
      ) : (
        <Notice tone="ochre" icon={WifiOff}>
          <p>
            {query.fetchStatus === "fetching"
              ? "Vérification en cours…"
              : "La vérification n’a pas abouti. Impossible de conclure pour le moment."}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" className="min-h-11 rounded-full" disabled={query.fetchStatus === "fetching"} onClick={() => void query.refetch()}>
              Vérifier à nouveau
            </Button>
            <Button type="button" variant="neutral" className="min-h-11 rounded-full" onClick={() => resumeEntry(entry.kind)}>
              Revenir à la saisie
            </Button>
          </div>
        </Notice>
      )}
    </section>
  );
}

function Fact({ term, children }: { readonly term: string; readonly children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="font-semibold break-words">{children}</dd>
    </div>
  );
}
