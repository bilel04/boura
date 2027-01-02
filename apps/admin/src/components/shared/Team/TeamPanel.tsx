"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Header } from "@/components/shared/Header/Header";
import { PasswordField } from "@/components/shared/PasswordField";
import { EmptyState, ListError, ListSkeleton } from "@/components/shared/LoadState";
import { Notice } from "@/components/shared/Notice";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/axios";
import { formatDayMonth, formatPrice, formatSeen, initialsOf, shopToday } from "@/lib/format";
import { useCurrentUser, type CurrentUser } from "@/lib/session";
import { teamService } from "@/services/team";
import { toursService } from "@/services/tours";
import { ROLE_LABELS } from "@/lib/enums";
import type { Role, Shop } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleDashed, CircleHelp, Clock, KeyRound, LoaderCircle, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { CopyButton, field, Handover, type HandoverData } from "./Handover";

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
const NeverSeen = () => <Badge tone="mauve" icon={CircleDashed} size="sm">Jamais connecté</Badge>;

const EMAIL_TAKEN = "existe déjà";
const OWN_PASSWORD_REFUSED = "Mot de passe incorrect";

const normalized = (email: string) => email.trim().toLowerCase();

/** Le compte d'une adresse, sur une liste relue à l'instant. */
async function findByEmail(email: string) {
  const users = await teamService.list();
  return users.find((user) => normalized(user.email) === normalized(email));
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

function AccountDialog({ account, self, found, opener, onOpenAccount, onClose }: {
  readonly account: CurrentUser | null;
  readonly self: boolean;
  /** Retrouvé après une création restée sans réponse. */
  readonly found: boolean;
  readonly opener: RefObject<HTMLElement | null>;
  readonly onOpenAccount: (user: CurrentUser, found?: boolean) => void;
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
  const [recover, setRecover] = useState(false);
  // Cette fenêtre est alors le dernier endroit où lire le mot de passe
  const [handover, setHandover] = useState<HandoverData>();
  const [duplicate, setDuplicate] = useState<CurrentUser>();
  // Adresse d'une création restée sans réponse : rien ne se recrée avant vérification
  const [unverified, setUnverified] = useState<string>();
  const [verification, setVerification] = useState<"running" | "absent" | "failed">();
  const [cutting, setCutting] = useState(false);
  const cutButton = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const newPasswordInput = useRef<HTMLInputElement>(null);
  const ownPasswordInput = useRef<HTMLInputElement>(null);
  const recoverButton = useRef<HTMLButtonElement>(null);
  const locked = useRef(false);
  const state = account && access(account);
  // Donner ou reprendre un accès admin redemande le mot de passe de qui agit
  const confirms = !self && role === "ADMIN" && (!account || account.role !== "ADMIN" || !!password);
  const changed = !!account && (name.trim() !== account.name || email.trim() !== account.email || role !== account.role
    || (role === "FLEURISTE" && shop !== account.shop)
    || (role !== "ADMIN" && endsOn !== (account.accessEndsOn ?? "")));

  function keep() {
    flushSync(() => setCutting(false));
    cutButton.current?.focus();
  }
  // Pendant un envoi, rien ne doit faire perdre son écran de remise
  function askCut() {
    if (locked.current) return;
    save.reset();
    setCutting(true);
  }
  function giveNewPassword() {
    flushSync(() => setRecover(true));
    newPasswordInput.current?.focus();
  }
  function keepPassword() {
    if (locked.current) return;
    flushSync(() => { setRecover(false); setPassword(""); });
    save.reset();
    recoverButton.current?.focus();
  }

  const save = useMutation({
    mutationFn: async (change: { isActive?: boolean }) => {
      // Couper n’envoie que la coupure : la saisie en cours, masquée, ne part pas avec
      if (account && change.isActive === false) return teamService.update(account.id, { isActive: false }).then(() => undefined);
      const dto = {
        name: name.trim(), email: email.trim(), role,
        ...(role === "FLEURISTE" ? { shop } : {}),
        ...(role !== "ADMIN" ? { accessEndsOn: endsOn || null } : {}),
        ...(password ? { password } : {}),
        ...(confirms ? { currentPassword: ownPassword } : {}),
        ...change,
      };
      // Les valeurs envoyées, et non la saisie, qui a pu changer pendant l’attente
      const sent = { name: dto.name, email: dto.email, password };
      if (account) {
        await teamService.update(account.id, dto);
        return password ? { ...sent, kind: "replaced" as const } : undefined;
      }
      const { accessEmailSent } = await teamService.create({ isActive: true, ...dto, password });
      // Une API antérieure ne dit rien : seul un échec annoncé retient la fenêtre
      return accessEmailSent === false ? { ...sent, kind: "created" as const } : undefined;
    },
    onSuccess: (result, change) => {
      void queryClient.invalidateQueries({ queryKey: teamKey });
      if (result) return setHandover(result);
      toast.success(change.isActive === false ? "Accès coupé" : account ? "Compte enregistré" : "Compte créé");
      onClose();
    },
    onError: async (error) => {
      const status = error instanceof ApiError ? error.statusCode : 0;
      const sentEmail = email;
      const silentFailure = status === 0 || status >= 500;
      if (!account && silentFailure) return setUnverified(sentEmail);
      // L'écriture a pu passer : la liste le dira
      if (silentFailure) void queryClient.invalidateQueries({ queryKey: teamKey });
      if (status === 400 && error.message === OWN_PASSWORD_REFUSED) return ownPasswordInput.current?.focus();
      if (status !== 409 || !error.message.includes(EMAIL_TAKEN)) return;
      const other = await findByEmail(sentEmail).catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: teamKey });
      if (!other || other.id === account?.id) return;
      flushSync(() => setDuplicate(other));
      emailInput.current?.focus();
    },
    onSettled: () => { locked.current = false; },
  });

  function send(change: { isActive?: boolean }) {
    if (locked.current) return;
    locked.current = true;
    setDuplicate(undefined);
    setVerification(undefined);
    save.mutate(change);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (unverified) return;
    // Rétablir : un compte coupé ou terminé redevient ouvert à l'enregistrement
    send(state && !state.open ? { isActive: true } : {});
  }

  async function verify() {
    if (!unverified || verification === "running") return;
    setVerification("running");
    try {
      const match = await findByEmail(unverified);
      void queryClient.invalidateQueries({ queryKey: teamKey });
      if (match) return onOpenAccount(match, true);
      setUnverified(undefined);
      setVerification("absent");
      save.reset();
    } catch {
      setVerification("failed");
    }
  }

  // La dernière étape se lit depuis son titre ; la coupure garde son focus sur « Annuler »
  useEffect(() => {
    if (handover) title.current?.focus();
  }, [handover]);

  const status = save.error instanceof ApiError ? save.error.statusCode : save.isError ? 0 : undefined;
  const silent = status === 0 || (status !== undefined && status >= 500);
  const ownRefused = status === 400 && save.error?.message === OWN_PASSWORD_REFUSED;
  const cutUnknown = silent && save.variables?.isActive === false;
  const failure = !save.isError || duplicate || ownRefused || (!account && silent) ? null
    : cutUnknown ? "Nous ne savons pas si l’accès est coupé. Fermez et regardez son état dans la liste."
    : status === 429 ? "Trop d’essais. Rien n’a été enregistré. Réessayez dans 15 minutes."
    : account && silent && password
      ? "Nous ne savons pas si le mot de passe est remplacé. Enregistrez à nouveau : le même mot de passe sera posé."
      : save.error.message;
  const heading = handover
    ? handover.kind === "created" ? "Transmettez l’accès" : "Transmettez le mot de passe"
    : cutting ? `Couper l’accès de ${account!.name} ?` : account ? account.name : "Nouveau compte";
  const pending = save.isPending;

  const passwordBlock = (
    <>
      <label className="grid gap-1.5">
        {account ? "Nouveau mot de passe provisoire" : "Mot de passe provisoire"}
        <input ref={newPasswordInput} className={field} required minLength={12} value={password} autoComplete="off"
          readOnly={pending} onChange={(event) => setPassword(event.target.value)} />
        <span className="font-normal text-muted-foreground">
          12 caractères, avec majuscule, minuscule, chiffre et caractère spécial.{account ? "" : " Sans & < > \". Il sera envoyé par e-mail à la personne."}
        </span>
      </label>
      <div className="grid grid-cols-2 items-start gap-2">
        <Button type="button" variant="outline" onClick={() => setPassword(suggestPassword())}>Proposer</Button>
        <CopyButton password={password} className="w-full" />
      </div>
    </>
  );

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending && !handover) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        restoreFocusTo={opener}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          title.current?.focus();
        }}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden bg-herbier-canvas p-0 sm:max-w-[480px]"
      >
        <div className="grid gap-2 px-5 pt-5 pb-3">
          <DialogTitle ref={title} tabIndex={-1} className="font-heading text-xl text-primary outline-none">
            {heading}
          </DialogTitle>
          <DialogDescription className={handover ? "sr-only" : undefined}>
            {handover ? "Le mot de passe à donner à la personne."
              : cutting ? "La session se ferme aussitôt. Le compte et son historique restent."
              : state ? `${state.label}${account.lastLoginAt ? "" : " · Jamais connecté"}`
              : "La personne devra changer le mot de passe à sa première connexion."}
          </DialogDescription>
        </div>
        {cutting && (
          <div className="grid gap-2 overflow-y-auto px-5 pb-5">
            <CutConfirmation account={account!} pending={pending}
              onCut={() => send({ isActive: false })} onKeep={keep} />
            {failure && <Notice tone="red">{failure}</Notice>}
          </div>
        )}
        {handover && (
          <>
            <div className="min-h-0 overflow-y-auto px-5 pb-4">
              <Handover data={handover} />
            </div>
            <div className="flex justify-end border-t px-5 py-3">
              <Button type="button" className="min-h-11 rounded-full" onClick={onClose}>Fermer</Button>
            </div>
          </>
        )}
        {/* Masqué et non retiré : la saisie en cours reste */}
        <form onSubmit={submit} className={cutting || handover ? "hidden" : "flex min-h-0 flex-col text-sm font-medium"}>
          <div className="grid min-h-0 gap-3 overflow-y-auto px-5 pb-4">
            {found && (
              <Notice tone="ochre" role="status">
                <span className="block font-semibold">Ce compte existe.</span>
                <span className="block font-normal">
                  Aucun second compte n’a été créé. Si la personne n’a pas reçu son accès, donnez-lui un nouveau mot de passe.
                </span>
              </Notice>
            )}
            {account && !self && (
              <div className="grid gap-3 rounded-xl border bg-card p-4">
                {recover ? (
                  <>
                    {passwordBlock}
                    <ul className="list-disc space-y-1 pl-5 font-normal">
                      <li>Aucun e-mail n’est envoyé : donnez-le de vive voix.</li>
                      <li>L’ancien mot de passe ne marchera plus.</li>
                      <li>Ses sessions ouvertes se fermeront.</li>
                    </ul>
                    <button type="button" className="min-h-11 justify-self-start font-semibold text-primary underline aria-disabled:cursor-default aria-disabled:opacity-60"
                      aria-disabled={pending} onClick={keepPassword}>
                      Garder le mot de passe actuel
                    </button>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="font-semibold">La personne ne peut pas se connecter ?</p>
                      <p className="font-normal text-muted-foreground">Donnez-lui un nouveau mot de passe provisoire. Le compte reste le même.</p>
                    </div>
                    <Button ref={recoverButton} type="button" variant="outline" className="justify-self-start" onClick={giveNewPassword}>
                      <KeyRound aria-hidden />
                      Donner un nouveau mot de passe
                    </Button>
                  </>
                )}
              </div>
            )}
            <label className="grid gap-1.5">
              Nom
              <input className={field} required minLength={2} value={name} readOnly={pending} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="grid gap-1.5">
              E-mail de connexion
              <input ref={emailInput} type="email" className={`${field} aria-invalid:border-destructive`} required value={email} readOnly={pending}
                aria-invalid={duplicate ? true : undefined} aria-describedby={duplicate ? "email-taken" : undefined}
                onChange={(event) => { setEmail(event.target.value); setDuplicate(undefined); }} />
            </label>
            {duplicate && (
              <Notice tone="ochre" role="alert">
                <div id="email-taken">
                  <span className="block font-semibold">Cette adresse a déjà un compte</span>
                  <span className="block font-normal">
                    {duplicate.name} · {ROLE_LABELS[duplicate.role]} · {duplicate.lastLoginAt ? "déjà connecté" : "jamais connecté"}.{" "}
                    {account ? "Rien n’a été enregistré." : "Aucun second compte n’a été créé."}
                  </span>
                </div>
                {!account && (
                  <Button type="button" variant="outline" className="mt-2" onClick={() => onOpenAccount(duplicate)}>
                    Ouvrir ce compte
                  </Button>
                )}
              </Notice>
            )}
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
                <input type="date" className={field} min={today} value={endsOn} readOnly={pending} onChange={(event) => setEndsOn(event.target.value)} />
                <span className="font-normal text-muted-foreground">Inclus. Vide : sans limite.</span>
              </label>
            )}
            {self && (
              <Link href="/change-password" className="flex min-h-11 items-center text-primary underline">
                Changer mon mot de passe
              </Link>
            )}
            {!account && passwordBlock}
            {confirms && (
              <div className="rounded-xl bg-rose-soft p-4">
                <PasswordField
                  id="own-password"
                  label="Votre mot de passe"
                  autoComplete="current-password"
                  ref={ownPasswordInput}
                  required
                  value={ownPassword}
                  readOnly={pending}
                  onChange={(event) => setOwnPassword(event.target.value)}
                  hint="Le vôtre, pas celui de la personne. Demandé pour un accès administrateur."
                  error={ownRefused ? "Mot de passe incorrect. C’est le vôtre, pas celui de la personne." : undefined}
                />
              </div>
            )}
            {self && <p className="font-normal text-muted-foreground">Vous ne pouvez pas changer votre rôle ni couper votre propre accès.</p>}
            {account && !self && state?.open && (
              <div className="border-t pt-3">
                <Button ref={cutButton} type="button" variant="destructiveOutline" className="aria-disabled:opacity-60" aria-disabled={pending} onClick={askCut}>
                  Couper l’accès
                </Button>
              </div>
            )}
          </div>
          {/* Hors de la zone qui défile : un refus se voit à côté des boutons */}
          {(failure || verification === "absent") && (
            <div className="px-5 pt-2 pb-3">
              {failure && <FieldError>{failure}</FieldError>}
              {verification === "absent" && (
                <p role="status" className="font-normal">Aucun compte avec cette adresse : vous pouvez le créer.</p>
              )}
            </div>
          )}
          {unverified && (
            <div className="px-5 pb-3">
              <Notice tone="ochre" icon={CircleHelp} role="alert">
                <span className="block font-semibold">Nous ne savons pas si le compte est créé.</span>
                <span className="block font-normal">
                  {verification === "failed"
                    ? "Toujours pas de réponse. Vérifiez à nouveau dans un instant."
                    : "La réponse n’est pas arrivée. Ne recréez rien avant d’avoir vérifié."}
                </span>
                <Button type="button" variant="outline" className="mt-2" aria-disabled={verification === "running"} onClick={() => void verify()}>
                  {verification === "running" ? "Vérification…" : "Vérifier dans la liste"}
                </Button>
              </Notice>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2 border-t px-5 py-3">
            <Button type="button" variant="neutral" className="min-h-11 rounded-full aria-disabled:cursor-default aria-disabled:opacity-60"
              aria-disabled={pending} onClick={() => { if (!locked.current) onClose(); }}>
              Annuler
            </Button>
            <Button type="submit" className="min-h-11 rounded-full aria-disabled:cursor-default aria-disabled:opacity-60"
              aria-disabled={pending || !!unverified}>
              {pending && <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" />}
              {!account ? "Créer le compte"
                : state && !state.open ? "Rétablir l’accès"
                : password && !changed ? "Remplacer le mot de passe" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TeamPanel() {
  const { data: me } = useCurrentUser();
  const users = useQuery({ queryKey: teamKey, queryFn: teamService.list });
  // `account: null` : nouveau compte ; rien : aucune fenêtre
  const [edited, setEdited] = useState<{ account: CurrentUser | null; found?: boolean }>();
  const opener = useRef<HTMLElement | null>(null);
  // Le focus revient au bouton d'origine, même après « Ouvrir ce compte »
  function openFrom(button: HTMLElement, account: CurrentUser | null) {
    opener.current = button;
    setEdited({ account });
  }
  // Coupés et terminés en bas de liste
  const sorted = [...(users.data ?? [])].sort((a, b) => Number(access(b).open) - Number(access(a).open));

  const nameOf = (user: CurrentUser) => user.name + (user.id === me?.id ? " (vous)" : "");
  const openAccount = (user: CurrentUser) => (
    <Button type="button" variant="outline" aria-label={`Ouvrir le compte de ${user.name}`} onClick={(event) => openFrom(event.currentTarget, user)}>
      Ouvrir
    </Button>
  );

  return (
    <>
      <Header title="Équipe" />
      <main className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">Qui peut se connecter, et à quoi</p>
          <Button type="button" className="min-h-11 rounded-full" onClick={(event) => openFrom(event.currentTarget, null)}>Créer un compte</Button>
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
                      {user.lastLoginAt && <p className="text-muted-foreground">Dernière connexion : {formatSeen(user.lastLoginAt)}</p>}
                      <div className="flex flex-wrap gap-2">
                        {!user.lastLoginAt && <NeverSeen />}
                        <StateBadge user={user} />
                      </div>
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
                      <td className="pr-3">{user.lastLoginAt ? formatSeen(user.lastLoginAt) : <NeverSeen />}</td>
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
      {edited && (
        <AccountDialog
          key={edited.account?.id ?? "new"}
          account={edited.account}
          self={!!edited.account && edited.account.id === me?.id}
          found={!!edited.found}
          opener={opener}
          onOpenAccount={(account, found) => setEdited({ account, found })}
          onClose={() => setEdited(undefined)}
        />
      )}
    </>
  );
}
