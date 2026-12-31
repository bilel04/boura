"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListError, ListSkeleton } from "@/components/shared/LoadState";
import { Notice } from "@/components/shared/Notice";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatDayMonth, formatPrice, formatSeen, initialsOf, shopToday } from "@/lib/format";
import { useCurrentUser, type CurrentUser } from "@/lib/session";
import { teamService } from "@/services/team";
import { toursService } from "@/services/tours";
import { ROLE_LABELS } from "@/lib/enums";
import type { Role, Shop } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Copy, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

const field = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";
const teamKey = ["team"] as const;

const dayLabel = (date: string) => date.split("-").reverse().join("/");

const STATES: Record<"active" | "ended" | "cut", { label: string; tone: Tone; icon: LucideIcon }> = {
  active: { label: "Actif", tone: "teal", icon: Check },
  ended: { label: "Accès terminé", tone: "ochre", icon: Clock },
  cut: { label: "Accès coupé", tone: "red", icon: X },
};

const ROLE_HELP: Record<Role, string> = {
  ADMIN: "Tout, y compris réglages et équipe",
  FLEURISTE: "L’atelier seulement, sans montant ni coordonnées",
  COURIER: "Sa tournée du jour",
};

/** L'état du compte : en badge dans la liste, en phrase dans sa fiche et en colonne « Accès ». */
function access(user: CurrentUser) {
  const end = user.accessEndsOn;
  if (!user.isActive) return { state: "cut" as const, open: false, label: "Accès coupé", until: "—" };
  if (!end) return { state: "active" as const, open: true, label: "Actif", until: "Sans limite" };
  return end < shopToday()
    ? { state: "ended" as const, open: false, label: `Accès terminé le ${dayLabel(end)}`, until: `Terminé le ${formatDayMonth(end)}` }
    : { state: "active" as const, open: true, label: `Accès jusqu’au ${dayLabel(end)} inclus`, until: `Jusqu’au ${formatDayMonth(end)}` };
}

function StateBadge({ user }: { readonly user: CurrentUser }) {
  const { label, tone, icon } = STATES[access(user).state];
  return <Badge tone={tone} icon={icon} size="sm">{label}</Badge>;
}

const roleOf = (user: CurrentUser) =>
  ROLE_LABELS[user.role] + (user.role === "FLEURISTE" ? ` · ${SHOP_LABELS[user.shop]}` : "");
const lastSeen = (user: CurrentUser) => (user.lastLoginAt ? formatSeen(user.lastLoginAt) : "Jamais");

/** Un mot de passe provisoire qui passe les règles de l'API, sans caractères ambigus. */
function suggestPassword() {
  const sets = ["abcdefghijkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!?@#%+-="];
  const random = (length: number) => crypto.getRandomValues(new Uint32Array(1))[0] % length;
  const pick = (set: string) => set[random(set.length)];
  const all = sets.join("");
  const chars = [...sets.map(pick), ...Array.from({ length: 10 }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

async function copyPassword(password: string) {
  try {
    await navigator.clipboard.writeText(password);
    toast.success("Mot de passe copié");
  } catch {
    toast.error("Copie impossible : sélectionnez le mot de passe.");
  }
}

/** Avertit, sans bloquer : un livreur peut avoir des arrêts à faire et de l'argent sur lui. */
function CutConfirmation({ account, pending, onCut, onKeep }: {
  readonly account: CurrentUser;
  readonly pending: boolean;
  readonly onCut: () => void;
  readonly onKeep: () => void;
}) {
  const courier = account.role === "COURIER";
  const load = useQuery({
    queryKey: ["courier-load", account.id],
    queryFn: () => toursService.load(account.id),
    enabled: courier,
    staleTime: 0,
  });
  const busy = !!load.data && (load.data.pendingDeliveries > 0 || load.data.cashHeld > 0);
  const unread = courier && load.isError;
  return (
    <div className="grid gap-2 text-sm">
      {courier && load.isPending && <p role="status">Vérification de ses livraisons et de son argent…</p>}
      {unread && <Notice tone="red">Impossible de vérifier ses livraisons et son argent.</Notice>}
      {busy && load.data && (
        <>
          <Notice tone="ochre">
            {load.data.pendingDeliveries} livraison{load.data.pendingDeliveries > 1 ? "s" : ""} à faire
            et {formatPrice(load.data.cashHeld)} chez {account.name}.
          </Notice>
          <Button asChild variant="outline"><Link href="/tours">Réaffecter les livraisons</Link></Button>
          <Button asChild variant="outline"><Link href="/cash">Voir ses espèces à la caisse</Link></Button>
        </>
      )}
      <Button type="button" variant="destructive" disabled={pending || (courier && load.isPending)} onClick={onCut}>
        {busy || unread ? "Couper quand même" : "Couper"}
      </Button>
      <Button type="button" variant="neutral" autoFocus disabled={pending} onClick={onKeep}>Annuler</Button>
    </div>
  );
}

function AccountDialog({ account, self, onClose }: {
  readonly account: CurrentUser | null;
  readonly self: boolean;
  readonly onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(account?.name ?? "");
  const [email, setEmail] = useState(account?.email ?? "");
  const [role, setRole] = useState<Role>(account?.role ?? "FLEURISTE");
  const [shop, setShop] = useState<Shop>(account?.shop ?? "MIDOUN");
  const today = shopToday();
  // Une date passée renvoyée telle quelle laisserait le compte fermé après « Rétablir »
  const ended = !!account?.accessEndsOn && account.accessEndsOn < today;
  const [endsOn, setEndsOn] = useState(ended ? "" : (account?.accessEndsOn ?? ""));
  const [password, setPassword] = useState("");
  const [ownPassword, setOwnPassword] = useState("");
  // Compte créé sans e-mail : cette fenêtre est le dernier endroit où lire le mot de passe
  const [unsent, setUnsent] = useState<{ email: string; password: string }>();
  const [cutting, setCutting] = useState(false);
  const cutButton = useRef<HTMLButtonElement>(null);
  const state = account && access(account);
  // Donner ou reprendre un accès admin redemande le mot de passe de qui agit
  const confirms = !self && role === "ADMIN" && (!account || account.role !== "ADMIN" || !!password);
  function keep() {
    flushSync(() => setCutting(false));
    cutButton.current?.focus();
  }
  const save = useMutation({
    mutationFn: async (change: { isActive?: boolean }) => {
      // Couper n’envoie que la coupure : la saisie en cours, masquée, ne part pas avec
      if (account && change.isActive === false) return teamService.update(account.id, { isActive: false });
      const dto = {
        name: name.trim(), email: email.trim(), role,
        ...(role === "FLEURISTE" ? { shop } : {}),
        ...(role !== "ADMIN" ? { accessEndsOn: endsOn || null } : {}),
        ...(password ? { password } : {}),
        ...(confirms ? { currentPassword: ownPassword } : {}),
        ...change,
      };
      if (account) return teamService.update(account.id, dto);
      const { accessEmailSent } = await teamService.create({ isActive: true, ...dto, password });
      // Une API antérieure ne dit rien : seul un échec annoncé retient la fenêtre.
      // Les valeurs envoyées, et non la saisie, qui a pu changer pendant l’attente
      return accessEmailSent === false ? { unsent: { email: dto.email, password } } : undefined;
    },
    onSuccess: (result, change) => {
      void queryClient.invalidateQueries({ queryKey: teamKey });
      if (result && "unsent" in result) return setUnsent(result.unsent);
      toast.success(change.isActive === false ? "Accès coupé" : account ? "Compte enregistré" : "Compte créé");
      onClose();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    // Rétablir : un compte coupé ou terminé redevient ouvert à l'enregistrement
    save.mutate(state && !state.open ? { isActive: true } : {});
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending && !unsent) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-[480px]">
        <DialogTitle className="font-heading text-xl text-primary">
          {cutting ? `Couper l’accès de ${account!.name} ?` : account ? account.name : unsent ? "Compte créé" : "Nouveau compte"}
        </DialogTitle>
        <DialogDescription>
          {cutting
            ? "La session se ferme aussitôt. Le compte et son historique restent."
            : state ? state.label : "La personne devra changer le mot de passe à sa première connexion."}
        </DialogDescription>
        {cutting && (
          <>
            <CutConfirmation account={account!} pending={save.isPending}
              onCut={() => save.mutate({ isActive: false })} onKeep={keep} />
            {save.isError && <Notice tone="red">{save.error.message}</Notice>}
          </>
        )}
        {unsent && (
          <div className="grid gap-3 text-sm">
            <Notice tone="red">
              L’envoi de l’e-mail d’accès à {unsent.email} n’a pas abouti. Donnez ce mot de passe de vive voix : il ne sera plus affiché.
            </Notice>
            <label className="grid gap-1.5 font-medium">
              Mot de passe provisoire
              <input className={field} readOnly value={unsent.password} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => void copyPassword(unsent.password)}>
                <Copy aria-hidden />
                Copier
              </Button>
              <Button type="button" onClick={onClose}>Fermer</Button>
            </div>
          </div>
        )}
        {/* Masqué et non retiré : la saisie en cours reste */}
        <form onSubmit={submit} className={cutting || unsent ? "hidden" : "grid gap-3 text-sm font-medium"}>
          <label className="grid gap-1.5">
            Nom
            <input className={field} required minLength={2} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="grid gap-1.5">
            E-mail de connexion
            <input type="email" className={field} required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5">Rôle</legend>
            {(Object.keys(ROLE_HELP) as Role[]).map((value) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-card p-3 has-checked:border-primary has-checked:bg-rose-soft has-disabled:cursor-default">
                <input type="radio" name="role" className="size-5 shrink-0 accent-primary" value={value}
                  aria-label={ROLE_LABELS[value]} aria-describedby={`role-${value}`}
                  checked={role === value} disabled={self} onChange={() => setRole(value)} />
                <span>
                  <span className="block font-semibold">{ROLE_LABELS[value]}</span>
                  <span id={`role-${value}`} className="block font-normal text-muted-foreground">{ROLE_HELP[value]}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {role === "FLEURISTE" && <ShopSelect label="Atelier" value={shop} onChange={setShop} />}
          {role !== "ADMIN" && (
              <label className="grid gap-1.5">
                {ended ? "Nouvelle date de fin (facultative)" : "Accès jusqu’au (facultatif)"}
                <input type="date" className={field} min={today} value={endsOn} onChange={(event) => setEndsOn(event.target.value)} />
                <span className="font-normal text-muted-foreground">Inclus. Vide : sans limite.</span>
              </label>
          )}
          {self ? (
            <Link href="/change-password" className="flex min-h-11 items-center text-primary underline">
              Changer mon mot de passe
            </Link>
          ) : (
            <>
            <label className="grid gap-1.5">
              {account ? "Nouveau mot de passe provisoire (facultatif)" : "Mot de passe provisoire"}
              <input className={field} required={!account} minLength={12} value={password} autoComplete="off"
                onChange={(event) => setPassword(event.target.value)} />
              <span className="font-normal text-muted-foreground">
                12 caractères, avec majuscule, minuscule, chiffre et caractère spécial. {account
                  ? "Donnez-le de vive voix."
                  : "Sans & < > \". Il sera envoyé par e-mail à la personne."}
              </span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => setPassword(suggestPassword())}>Proposer</Button>
              <Button type="button" variant="outline" disabled={!password} onClick={() => void copyPassword(password)}>
                <Copy aria-hidden />
                Copier
              </Button>
            </div>
            </>
          )}
          {confirms && (
            <label className="grid gap-1.5">
              Votre mot de passe
              <input type="password" className={field} required autoComplete="current-password" value={ownPassword}
                onChange={(event) => setOwnPassword(event.target.value)} />
              <span className="font-normal text-muted-foreground">Demandé pour un accès administrateur.</span>
            </label>
          )}
          {self && <p className="font-normal text-muted-foreground">Vous ne pouvez pas changer votre rôle ni couper votre propre accès.</p>}
          {save.isError && <FieldError>{save.error.message}</FieldError>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="neutral" className="min-h-11 rounded-full" disabled={save.isPending} onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="min-h-11 rounded-full" disabled={save.isPending}>
              {!account ? "Créer le compte" : state && !state.open ? "Rétablir l’accès" : "Enregistrer"}
            </Button>
          </div>
        </form>
        {account && !self && state?.open && !cutting && (
          <div className="border-t pt-3">
            <Button ref={cutButton} type="button" variant="destructiveOutline" onClick={() => { save.reset(); setCutting(true); }}>
              Couper l’accès
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function TeamPanel() {
  const { data: me } = useCurrentUser();
  const users = useQuery({ queryKey: teamKey, queryFn: teamService.list });
  // `null` : nouveau compte ; rien : aucune fenêtre
  const [edited, setEdited] = useState<CurrentUser | null>();
  // Coupés et terminés en bas de liste
  const sorted = [...(users.data ?? [])].sort((a, b) => Number(access(b).open) - Number(access(a).open));

  const nameOf = (user: CurrentUser) => user.name + (user.id === me?.id ? " (vous)" : "");
  const openAccount = (user: CurrentUser) => (
    <Button type="button" variant="outline" aria-label={`Ouvrir le compte de ${user.name}`} onClick={() => setEdited(user)}>
      Ouvrir
    </Button>
  );

  return (
    <>
      <Header title="Équipe" />
      <main className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">Qui peut se connecter, et à quoi</p>
          <Button type="button" className="min-h-11 rounded-full" onClick={() => setEdited(null)}>Créer un compte</Button>
        </div>
        {users.isPending && <ListSkeleton label="Chargement de l’équipe" />}
        {users.isError && <ListError title="Impossible de charger l’équipe" onRetry={() => void users.refetch()} />}
        {users.data && !sorted.length && <EmptyState title="Aucun compte" text="Créez le premier compte." />}
        {!!sorted.length && (
          <>
            <ul aria-label="Comptes" className="grid gap-3 lg:hidden">
              {sorted.map((user) => (
                <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-rose text-sm font-semibold text-primary">
                      {initialsOf(user.name)}
                    </span>
                    <div className="min-w-0 space-y-1 text-sm">
                      <p className="break-words font-semibold">{nameOf(user)}</p>
                      <p className="text-muted-foreground">{roleOf(user)} · {access(user).until}</p>
                      <p className="text-muted-foreground">Dernière connexion : {lastSeen(user)}</p>
                      <StateBadge user={user} />
                    </div>
                  </div>
                  {openAccount(user)}
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-xl border bg-card px-4 py-2 lg:block">
              <table aria-label="Comptes" className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs tracking-wide text-mauve uppercase">
                    {["Nom", "Rôle", "Accès", "Dernière connexion", "État"].map((label) => (
                      <th key={label} className="py-2 pr-3 font-semibold">{label}</th>
                    ))}
                    <th><span className="sr-only">Ouvrir</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {sorted.map((user) => (
                    <tr key={user.id}>
                      <td className="py-2 pr-3 font-semibold break-words">{nameOf(user)}</td>
                      <td className="pr-3">{roleOf(user)}</td>
                      <td className="pr-3">{access(user).until}</td>
                      <td className="pr-3">{lastSeen(user)}</td>
                      <td className="pr-3"><StateBadge user={user} /></td>
                      <td className="py-2 text-right">{openAccount(user)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
      {edited !== undefined && (
        <AccountDialog key={edited?.id ?? "new"} account={edited} self={edited?.id === me?.id} onClose={() => setEdited(undefined)} />
      )}
    </>
  );
}
