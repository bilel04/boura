import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { Copy, MailX, MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const field = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";

/** Ce qu'il reste à donner de vive voix : les valeurs envoyées, et non la saisie. */
export interface HandoverData {
  kind: "created" | "replaced";
  name: string;
  email: string;
  password: string;
}

export function CopyButton({ password, className }: { readonly password: string; readonly className?: string }) {
  // La valeur dont la copie a échoué : l'avis disparaît quand elle change
  const [failed, setFailed] = useState<string>();

  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setFailed(undefined);
      toast.success("Mot de passe copié");
    } catch {
      setFailed(password);
    }
  }

  return (
    <div className="grid gap-1">
      <Button type="button" variant="outline" className={className} disabled={!password} onClick={() => void copy()}>
        <Copy aria-hidden />
        Copier
      </Button>
      {failed === password && (
        <p role="alert" className="text-xs text-warning-ink">Copie impossible : sélectionnez le mot de passe.</p>
      )}
    </div>
  );
}

/** Dernier endroit où lire le mot de passe : le parent garde la fenêtre jusqu'à « Fermer ». */
export function Handover({ data }: { readonly data: HandoverData }) {
  const created = data.kind === "created";
  const steps = [
    "Copiez le mot de passe, ou notez-le.",
    "Donnez-le de vive voix, avec l’adresse de connexion.",
    `À la ${created ? "première" : "prochaine"} connexion, la personne choisira le sien.`,
  ];
  return (
    <div className="grid gap-3 text-sm">
      <Notice tone="teal">
        <span className="block font-semibold">{created ? "Le compte est créé" : "Le mot de passe est remplacé"}</span>
        <span className="block font-normal break-words">{data.name} · {data.email}</span>
        {!created && <span className="block font-normal">L’ancien ne marche plus et les sessions ouvertes sont fermées.</span>}
      </Notice>
      {created ? (
        <Notice tone="red" icon={MailX}>
          <span className="block font-semibold">L’accès n’a pas été transmis</span>
          <span className="block font-normal">L’envoi de l’e-mail n’a pas abouti. La personne ne connaît pas encore son mot de passe.</span>
        </Notice>
      ) : (
        <Notice tone="ochre" icon={MessageCircle}>
          <span className="block font-semibold">À transmettre de vive voix</span>
          <span className="block font-normal">Aucun e-mail n’est envoyé.</span>
        </Notice>
      )}
      <label className="grid gap-1.5 font-medium">
        Mot de passe provisoire
        <input className={`${field} bg-muted text-base font-semibold tracking-wide`} readOnly value={data.password} />
      </label>
      <CopyButton password={data.password} className="w-full" />
      <ol className="grid gap-2">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-3">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-rose-soft text-xs font-semibold text-mauve">
              {index + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground">
        Il ne sera plus affiché après la fermeture.
        {created && " S’il est perdu, ouvrez le compte et donnez-en un nouveau."}
      </p>
    </div>
  );
}
