"use client";

import { Button } from "@/components/ui/button";
import {
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useMarkAllAsRead,
  useMarkAsRead,
  useNotificationInbox,
} from "@/queries/notifications";
import type { InboxNotification } from "@/types/notification";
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
  const locked = useRef(false);
  const pending = markOne.isPending || markAll.isPending;
  const selectedItem =
    selected &&
    (query.data?.find((item) => item.id === selected.id) ?? selected);

  useEffect(() => {
    if (selected) heading.current?.focus();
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
    setError("");
    setSelected(item);
    if (!item.isRead) void recordRead(item);
  }

  const showMarkAll = unread > 0 || query.data?.some((item) => !item.isRead);

  return (
    <DialogContent
      showCloseButton={false}
      className="top-16 max-h-[calc(100dvh-5rem)] -translate-y-0 overflow-y-auto bg-herbier-canvas p-4 sm:right-5 sm:left-auto sm:max-w-md sm:translate-x-0"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <DialogTitle
            ref={heading}
            tabIndex={-1}
            className="font-heading text-xl text-primary"
          >
            {selectedItem
              ? describeNotification(selectedItem).title
              : "Notifications"}
          </DialogTitle>
          <DialogDescription>
            {selectedItem
              ? "Détail de la notification"
              : unread > 0
                ? `${unread} non lue${unread === 1 ? "" : "s"}`
                : "Activité récente du backoffice"}
          </DialogDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-full"
          onClick={onClose}
        >
          Fermer
        </Button>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-lg border p-3 text-sm text-destructive"
        >
          {error}
        </p>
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
              Revenir aux notifications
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
          {showMarkAll && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 justify-self-start rounded-full"
              disabled={pending}
              onClick={() => recordRead()}
            >
              {markAll.isPending ? "Enregistrement…" : "Tout marquer comme lu"}
            </Button>
          )}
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
    </DialogContent>
  );
}
