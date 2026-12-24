"use client";

import { Header } from "@/components/shared/Header/Header";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatPrice } from "@/lib/format";
import { useCurrentUser, type CurrentUser } from "@/lib/session";
import { teamService } from "@/services/team";
import { toursService } from "@/services/tours";
import type { Role, Shop } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

const field = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2";
const ROLES: Record<Role, string> = { ADMIN: "Admin", FLEURISTE: "Fleuriste", COURIER: "Livreur" };
const teamKey = ["team"] as const;

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
const when = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const dayLabel = (date: string) => date.split("-").reverse().join("/");

function access(user: CurrentUser): { label: string; open: boolean } {
  if (!user.isActive) return { label: "Accès coupé", open: false };
  if (!user.accessEndsOn) return { label: "Actif", open: true };
  return user.accessEndsOn < shopDay.format(new Date())
    ? { label: `Accès terminé le ${dayLabel(user.accessEndsOn)}`, open: false }
    : { label: `Accès jusqu’au ${dayLabel(user.accessEndsOn)} inclus`, open: true };
}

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
    <div className="space-y-2 text-sm">
      <p>Couper l’accès de {account.name} ? La session se ferme aussitôt. Le compte et son historique restent.</p>
      {courier && load.isPending && <p role="status">Vérification de ses livraisons et de son argent…</p>}
      {unread && <p role="alert" className="text-destructive">Impossible de vérifier ses livraisons et son argent.</p>}
      {busy && load.data && (
        <div role="alert" className="space-y-1 rounded-lg bg-error-container p-3 text-on-error-container">
          <p>
            {load.data.pendingDeliveries} livraison{load.data.pendingDeliveries > 1 ? "s" : ""} à faire
            et {formatPrice(load.data.cashHeld)} chez {account.name}.
          </p>
          <p className="flex flex-wrap gap-x-4">
            <Link href="/tours" className="inline-flex min-h-11 items-center underline">Réaffecter les livraisons</Link>
            <Link href="/cash" className="inline-flex min-h-11 items-center underline">Voir la remise de caisse</Link>
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="destructive" className="min-h-11 rounded-full"
          disabled={pending || (courier && load.isPending)} onClick={onCut}>
          {busy || unread ? "Couper quand même" : "Couper"}
        </Button>
        <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={onKeep}>
          Garder l’accès
        </Button>
      </div>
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
  const today = shopDay.format(new Date());
  // Une date passée renvoyée telle quelle laisserait le compte fermé après « Rétablir »
  const ended = !!account?.accessEndsOn && account.accessEndsOn < today;
  const [endsOn, setEndsOn] = useState(ended ? "" : (account?.accessEndsOn ?? ""));
  const [password, setPassword] = useState("");
  const [cutting, setCutting] = useState(false);
  const state = account && access(account);
  const save = useMutation({
    mutationFn: (change: { isActive?: boolean }) => {
      const dto = {
        name: name.trim(), email: email.trim(), role,
        ...(role === "FLEURISTE" ? { shop } : {}),
        ...(role !== "ADMIN" ? { accessEndsOn: endsOn || null } : {}),
        ...(password ? { password } : {}),
        ...change,
      };
      return account
        ? teamService.update(account.id, dto)
        : teamService.create({ isActive: true, ...dto, password });
    },
    onSuccess: (_, change) => {
      void queryClient.invalidateQueries({ queryKey: teamKey });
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
    <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-[480px]">
        <DialogTitle className="font-heading text-xl text-primary">{account ? account.name : "Nouveau compte"}</DialogTitle>
        <DialogDescription>
          {state ? state.label : "La personne devra changer le mot de passe à sa première connexion."}
        </DialogDescription>
        <form onSubmit={submit} className="grid gap-3 text-sm font-medium">
          <label className="grid gap-1.5">
            Nom
            <input className={field} required minLength={2} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="grid gap-1.5">
            E-mail de connexion
            <input type="email" className={field} required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="grid gap-1.5">
            Rôle
            <select className={field} value={role} disabled={self} onChange={(event) => setRole(event.target.value as Role)}>
              <option value="ADMIN">Admin : tout, y compris réglages et équipe</option>
              <option value="FLEURISTE">Fleuriste : l’atelier seulement, sans montant ni coordonnées</option>
              <option value="COURIER">Livreur : sa tournée du jour</option>
            </select>
          </label>
          {role === "FLEURISTE" && <ShopSelect label="Atelier" value={shop} onChange={setShop} />}
          {role !== "ADMIN" && (
              <label className="grid gap-1.5">
                {ended ? "Nouvelle date de fin (facultative)" : "Accès jusqu’au (facultatif)"}
                <input type="date" className={field} min={today} value={endsOn} onChange={(event) => setEndsOn(event.target.value)} />
                <span className="font-normal text-muted-foreground">Inclus. Vide : sans limite.</span>
              </label>
          )}
          <label className="grid gap-1.5">
            {account ? "Nouveau mot de passe provisoire (facultatif)" : "Mot de passe provisoire"}
            <input className={field} required={!account} minLength={12} value={password} autoComplete="off"
              onChange={(event) => setPassword(event.target.value)} />
            <span className="font-normal text-muted-foreground">
              12 caractères, avec majuscule, minuscule, chiffre et caractère spécial. Donnez-le de vive voix.
            </span>
          </label>
          <Button type="button" variant="outline" className="min-h-11 justify-self-start rounded-full" onClick={() => setPassword(suggestPassword())}>
            Proposer un mot de passe
          </Button>
          {self && <p className="font-normal text-muted-foreground">Vous ne pouvez pas changer votre rôle ni couper votre propre accès.</p>}
          {save.isError && <p role="alert" className="text-destructive">{save.error.message}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="min-h-11 rounded-full" disabled={save.isPending} onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="min-h-11 rounded-full" disabled={save.isPending}>
              {!account ? "Créer le compte" : state && !state.open ? "Rétablir l’accès" : "Enregistrer"}
            </Button>
          </div>
        </form>
        {account && !self && state?.open && (
          <div className="border-t pt-3">
            {cutting ? (
              <CutConfirmation account={account} pending={save.isPending}
                onCut={() => save.mutate({ isActive: false })} onKeep={() => setCutting(false)} />
            ) : (
              <Button type="button" variant="outline" className="min-h-11 rounded-full border-destructive text-destructive" onClick={() => setCutting(true)}>
                Couper l’accès
              </Button>
            )}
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

  return (
    <>
      <Header title="Équipe" />
      <main className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">Qui peut se connecter, et à quoi</p>
          <Button type="button" className="min-h-11 rounded-full" onClick={() => setEdited(null)}>Créer un compte</Button>
        </div>
        {users.isPending && <p role="status">Chargement…</p>}
        {users.isError && (
          <div role="alert" className="space-y-2">
            <p>Impossible de charger l’équipe.</p>
            <Button type="button" className="min-h-11 rounded-full" onClick={() => users.refetch()}>Réessayer</Button>
          </div>
        )}
        <ul aria-label="Comptes" className="grid gap-3">
          {sorted.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="min-w-0 text-sm">
                <p className="break-words font-semibold">{user.name}{user.id === me?.id && " (vous)"}</p>
                <p className="text-muted-foreground">
                  {ROLES[user.role]}{user.role === "FLEURISTE" && ` · ${SHOP_LABELS[user.shop]}`} · {access(user).label}
                </p>
                <p className="text-muted-foreground">
                  {user.lastLoginAt ? `Dernière connexion : ${when.format(new Date(user.lastLoginAt))}` : "Jamais connecté"}
                </p>
              </div>
              <Button type="button" variant="outline" className="min-h-11 rounded-full" aria-label={`Ouvrir le compte de ${user.name}`} onClick={() => setEdited(user)}>
                Ouvrir
              </Button>
            </li>
          ))}
        </ul>
      </main>
      {edited !== undefined && (
        <AccountDialog key={edited?.id ?? "new"} account={edited} self={edited?.id === me?.id} onClose={() => setEdited(undefined)} />
      )}
    </>
  );
}
