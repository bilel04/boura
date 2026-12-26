"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Button } from "@/components/ui/button";
import {
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  useMarkAllAsRead,
  useMarkAsRead,
  useNotificationInbox,
} from "@/queries/notifications";
import type { InboxNotification } from "@/types/notification";
import { ArrowLeft, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NotificationDetail } from "./NotificationDetailModal";
import { NotificationItem } from "./NotificationItem";
import { describeNotification } from "./notification-helpers";

interface Props {
  adminId: string;
  open: boolean;
  unread: number;
  onClose: () => void;
}

export function NotificationPanel({ adminId, open, unread, onClose }: Props) {
  const query = useNotificationInbox(adminId, open);
  const markOne = useMarkAsRead(adminId);
  const markAll = useMarkAllAsRead(adminId);
  const [selected, setSelected] = useState<InboxNotification | null>(null);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const openedFrom = useRef<{ id: string; scrollTop: number } | null>(null);
  const locked = useRef(false);
  const pending = markOne.isPending || markAll.isPending;
  const selectedItem =
    selected &&
    (query.data?.find((item) => item.id === selected.id) ?? selected);

  const detail = selectedItem ? describeNotification(selectedItem) : null;

  useEffect(() => {
    const scrollArea = body.current;
    if (selected) {
      scrollArea?.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
      return;
    }

    const previous = openedFrom.current;
    if (!previous || !scrollArea) return;
    openedFrom.current = null;
    scrollArea.scrollTop = previous.scrollTop;
    const opener = scrollArea.querySelector<HTMLButtonElement>(
      `[data-notification-id="${CSS.escape(previous.id)}"]`,
    );
    if (opener) opener.focus();
    else heading.current?.focus();
  }, [selected]);

  async function recordRead(item?: InboxNotification) {
    if (locked.current) return;
    locked.current = true;
    setError("");
    try {
      if (item) {
        await markOne.mutateAsync(item.id);
      } else {
        await markAll.mutateAsync();
      }
    } catch {
      setError(
        "Impossible de marquer les notifications comme lues. Réessayez.",
      );
    } finally {
      locked.current = false;
    }
  }

  function openItem(item: InboxNotification) {
    openedFrom.current = {
      id: item.id,
      scrollTop: body.current?.scrollTop ?? 0,
    };
    setError("");
    setSelected(item);
    if (!item.isRead) void recordRead(item);
  }

  const showMarkAll = unread > 0 || query.data?.some((item) => !item.isRead);

  return (
    <DialogContent
      showCloseButton={false}
      className={cn(
        "flex max-h-[calc(100dvh-5rem)] flex-col gap-0 -translate-y-0 overflow-hidden bg-herbier-canvas p-0 sm:top-16 sm:right-5 sm:left-auto sm:max-w-md sm:translate-x-0",
        detail
          ? "top-auto right-0 bottom-0 left-0 max-w-none translate-x-0 rounded-t-2xl rounded-b-none pb-[env(safe-area-inset-bottom)] sm:bottom-auto sm:rounded-xl sm:pb-0"
          : "top-16",
      )}
    >
      <header className="shrink-0 border-b bg-card px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <DialogTitle
              ref={heading}
              tabIndex={-1}
              className="flex items-center gap-2 break-words font-heading text-xl text-primary"
            >
              {detail && (
                <detail.Icon
                  aria-hidden
                  className={`size-5 shrink-0 ${detail.color}`}
                />
              )}
              {detail?.title ?? "Notifications"}
            </DialogTitle>
            <DialogDescription>
              {detail
                ? "Détail de la notification"
                : unread > 0
                  ? `${unread} non lue${unread === 1 ? "" : "s"}`
                  : "Activité récente du backoffice"}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            className="size-11 shrink-0 rounded-full"
            aria-label="Fermer les notifications"
            onClick={onClose}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
        {!selectedItem && showMarkAll && (
          <Button
            type="button"
            variant="ghost"
            className="mt-1 min-h-11 rounded-full"
            disabled={pending}
            onClick={() => recordRead()}
          >
            {markAll.isPending ? "Enregistrement…" : "Tout marquer comme lu"}
          </Button>
        )}
      </header>

      <div
        ref={body}
        className="min-h-0 space-y-3 overflow-y-auto overscroll-contain p-4"
      >
        {error && (
          <FieldError className="rounded-lg border p-3">
            {error}
          </FieldError>
        )}
        {selectedItem ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 rounded-full"
                disabled={pending}
                onClick={() => {
                  setSelected(null);
                  setError("");
                }}
              >
                <ArrowLeft aria-hidden className="size-4" /> Revenir aux
                notifications
              </Button>
              {error && !selectedItem.isRead && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full"
                  disabled={pending}
                  onClick={() => recordRead(selectedItem)}
                >
                  Réessayer
                </Button>
              )}
            </div>
            <NotificationDetail
              notification={selectedItem}
              onNavigate={onClose}
            />
          </>
        ) : (
          <>
            {query.isPending ? (
              <div
                className="grid gap-2"
                role="status"
                aria-label="Chargement des notifications"
              >
                {[0, 1, 2].map((row) => (
                  <Skeleton className="h-16 rounded-lg" key={row} />
                ))}
              </div>
            ) : query.isError ? (
              <div className="rounded-xl border bg-card p-4">
                <p role="alert">Impossible de charger les notifications.</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 min-h-11 rounded-full"
                  onClick={() => query.refetch()}
                >
                  Réessayer
                </Button>
              </div>
            ) : query.data.length === 0 ? (
              <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
                Aucune notification récente.
              </p>
            ) : (
              <ul aria-label="Notifications récentes" className="grid gap-2">
                {query.data.map((item) => (
                  <li key={item.id}>
                    <NotificationItem
                      notification={item}
                      onOpen={() => openItem(item)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </DialogContent>
  );
}
