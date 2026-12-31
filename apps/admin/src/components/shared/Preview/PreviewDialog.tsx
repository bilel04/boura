"use client";

import { Segmented } from "@/components/shared/Segmented";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { holdBack } from "@/lib/history-guard";
import {
  PREVIEW_CHANNEL,
  previewData,
  previewNotes,
  type FromPreview,
  type PreviewSource,
  type PreviewView,
  type ToPreview,
} from "@/lib/preview";
import { cn } from "@/lib/utils";
import { useCategories } from "@/queries/categories";
import { useActiveColors } from "@/queries/colors";
import { useSettings } from "@/queries/settings";
import { useShopInfo } from "@/queries/shop-info";
import { BOUQUET_STATUS_CONFIG } from "@/types/bouquet";
import { ChevronDown, ChevronLeft, Eye, Info, Maximize, Minimize, Monitor, Pencil, Smartphone, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";

const PHONE = 390;
const DESKTOP = 1440;

interface Props {
  readonly source: PreviewSource;
  /** La version enregistrée, ou la saisie en cours. */
  readonly saved?: boolean;
  readonly onClose: () => void;
  /** Depuis la liste : ouvrir le formulaire. */
  readonly onEdit?: () => void;
  readonly restoreFocusTo: RefObject<HTMLButtonElement | null>;
}

function subscribeWidth(change: () => void) {
  window.addEventListener("resize", change);
  return () => window.removeEventListener("resize", change);
}

/** Le site, dans un cadre de même origine : 390 px ou 1440 px réduits à la place disponible. */
function Frame({
  title,
  desktop,
  full,
  frame,
}: {
  title: string;
  desktop: boolean;
  full: boolean;
  frame: RefObject<HTMLIFrameElement | null>;
}) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const read = () => setBox({ width: node.clientWidth, height: node.clientHeight });
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const width = desktop ? DESKTOP : PHONE;
  const scale = desktop && !full && box.width ? Math.min(1, box.width / DESKTOP) : 1;

  return (
    <div ref={measure} className={cn("min-h-0 min-w-0 flex-1", desktop && full ? "overflow-auto" : "overflow-hidden")}>
      <div
        // La bordure reste autour : le site garde toute sa largeur
        className="mx-auto h-full max-w-full overflow-hidden sm:box-content sm:rounded-2xl sm:border sm:shadow-sm"
        style={desktop ? { width: full ? DESKTOP : DESKTOP * scale, maxWidth: "none" } : { width: PHONE }}
      >
        <iframe
          ref={frame}
          src="/preview"
          title={title}
          className="block origin-top-left border-0"
          style={{
            width: desktop ? width : "100%",
            height: scale === 1 ? "100%" : box.height / scale,
            transform: scale === 1 ? undefined : `scale(${scale})`,
          }}
        />
      </div>
    </div>
  );
}

export function PreviewDialog({ source, saved = false, onClose, onEdit, restoreFocusTo }: Props) {
  const categories = useCategories();
  const colors = useActiveColors();
  const settings = useSettings();
  const shop = useShopInfo();
  const [view, setView] = useState<PreviewView>("detail");
  const [screen, setScreen] = useState<"mobile" | "desktop">("mobile");
  const [full, setFull] = useState(false);
  const [unfolded, setUnfolded] = useState(false);
  const [inactive, setInactive] = useState(0);
  const [ready, setReady] = useState(0);
  // L'heure est celle de l'ouverture : rien ne change sous les yeux
  const [now] = useState(() => new Date());
  const frame = useRef<HTMLIFrameElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const narrow = useSyncExternalStore(subscribeWidth, () => window.innerWidth < 640, () => false);

  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => holdBack(() => latest.current()), []);

  const value = (key: string) => settings.data?.settings.find((one) => one.key === key)?.value ?? undefined;
  const context = {
    categories: categories.data ?? [],
    colors: colors.data ?? [],
    newBadgeDays: value("newBadgeDays"),
    sameDayCutoffHour: value("sameDayCutoffHour"),
    phone: shop.data?.phone ?? "",
    now,
  };
  const notes = previewNotes(source, context);
  const warnings = notes.filter((note) => note.warning).length;
  const loading = [categories, colors, settings, shop].some((query) => query.isPending);
  const failed = [categories, colors, settings, shop].some((query) => query.isError);
  const offCatalogue = view === "card" && source.status !== "available";
  const message = loading ? "" : JSON.stringify(previewData(source, context));

  useEffect(() => {
    function receive(event: MessageEvent<FromPreview>) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.channel !== PREVIEW_CHANNEL) return;
      if (event.data.type === "ready") setReady((count) => count + 1);
      else if (event.data.type === "escape") latest.current();
      else setInactive((count) => count + 1);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  useEffect(() => {
    if (!ready || !message) return;
    const show: ToPreview = { channel: PREVIEW_CHANNEL, type: "show", data: JSON.parse(message), view };
    frame.current?.contentWindow?.postMessage(show, window.location.origin);
  }, [ready, message, view]);

  useEffect(() => {
    if (!inactive) return;
    const timer = window.setTimeout(() => setInactive(0), 3000);
    return () => window.clearTimeout(timer);
  }, [inactive]);

  const desktop = screen === "desktop";
  const back = saved ? "Retour à la liste" : "Retour à la saisie";
  const frameTitle = `${view === "card" ? "Carte" : "Fiche"} du bouquet, vue ${desktop ? "ordinateur" : "mobile"}`;

  const facts = (
    <ul className="grid gap-2 text-sm">
      {notes.map((note) => (
        <li
          key={note.text}
          className={cn(
            "flex gap-2 rounded-lg p-2.5",
            note.warning ? "bg-warning-soft text-warning-ink" : "bg-muted text-muted-foreground",
          )}
        >
          {note.warning ? (
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          ) : (
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          )}
          {note.text}
        </li>
      ))}
    </ul>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        restoreFocusTo={restoreFocusTo}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          title.current?.focus();
        }}
        className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-herbier-canvas p-0 sm:max-w-none"
      >
        <header className="flex shrink-0 items-center justify-between gap-2 bg-warning-soft px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 text-warning-ink sm:px-4">
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 min-w-11 rounded-full"
            aria-label={back}
            onClick={onClose}
          >
            <ChevronLeft aria-hidden className="size-5" />
            <span className="max-sm:hidden">{back}</span>
          </Button>
          <DialogTitle ref={title} tabIndex={-1} className="flex items-center gap-2 font-body text-sm font-semibold outline-none">
            <Eye aria-hidden className="size-4" />
            Aperçu — non publié
          </DialogTitle>
          {onEdit ? (
            <Button type="button" variant="ghost" className="min-h-11 rounded-full" onClick={onEdit}>
              <Pencil aria-hidden className="size-4" />
              Modifier
            </Button>
          ) : (
            <span aria-hidden className="size-11" />
          )}
        </header>
        <DialogDescription className="sr-only">
          {saved ? "La version enregistrée." : "Votre saisie en cours. Rien n’est enregistré."}
        </DialogDescription>
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <aside className="grid shrink-0 content-start gap-3 p-3 sm:w-76 sm:overflow-y-auto sm:border-r sm:bg-card sm:p-4">
            <div className="max-sm:hidden">
              <p className="break-words font-heading text-xl text-primary">{source.name.trim() || "Sans nom"}</p>
              <p className="text-sm text-muted-foreground">
                {saved ? "La version enregistrée." : "Votre saisie en cours. Rien n’est enregistré."}
              </p>
            </div>
            <Segmented
              label="Page du site"
              options={[["detail", "Fiche"], ["card", "Carte"]] as const}
              value={view}
              onChange={setView}
              itemClassName="flex-1"
            />
            <Segmented
              label="Écran"
              options={[
                ["mobile", <><Smartphone key="i" aria-hidden className="size-4" /> Mobile</>],
                ["desktop", <><Monitor key="i" aria-hidden className="size-4" /> Ordinateur</>],
              ] as const}
              value={screen}
              onChange={setScreen}
              itemClassName="flex-1 gap-1.5"
            />
            <div className="sm:hidden">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 w-full justify-between"
                aria-expanded={unfolded}
                onClick={() => setUnfolded((open) => !open)}
              >
                À savoir{warnings > 0 && ` · ${warnings} avertissement${warnings > 1 ? "s" : ""}`}
                <ChevronDown aria-hidden className={cn("size-4", unfolded && "rotate-180")} />
              </Button>
              {unfolded && facts}
            </div>
            <div className="grid gap-3 max-sm:hidden">
              {facts}
              <p className="text-sm text-muted-foreground">
                Les boutons WhatsApp, appel et liens du site sont inactifs ici.
              </p>
            </div>
          </aside>
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-muted sm:p-4">
            {failed && (
              <p role="alert" className="p-3 text-sm">
                Une partie des réglages n’a pas pu être chargée : l’aperçu peut différer du site.
              </p>
            )}
            {offCatalogue ? (
              <p className="m-auto max-w-sm p-6 text-center">
                Pas de carte dans le catalogue. Le catalogue montre seulement les bouquets « Disponible ». Celui-ci
                est « {BOUQUET_STATUS_CONFIG[source.status].label} ».
              </p>
            ) : (
              <Frame title={frameTitle} desktop={desktop} full={full} frame={frame} />
            )}
            {desktop && narrow && !offCatalogue && (
              <Button
                type="button"
                variant="outline"
                className="absolute right-3 bottom-3 min-h-11 rounded-full bg-card shadow-md"
                onClick={() => setFull((value) => !value)}
              >
                {full ? <Minimize aria-hidden className="size-4" /> : <Maximize aria-hidden className="size-4" />}
                {full ? "Ajuster à l’écran" : "Taille réelle"}
              </Button>
            )}
            <p
              role="status"
              className={cn(
                inactive
                  ? "absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-2 text-sm whitespace-nowrap text-primary-foreground shadow-md"
                  : "sr-only",
              )}
            >
              {inactive > 0 && "Inactif dans l’aperçu."}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
