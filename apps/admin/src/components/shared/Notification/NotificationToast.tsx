"use client";

import { Button } from "@/components/ui/button";
import { useMarkAsRead } from "@/queries/notifications";
import { useNotificationsStore } from "@/stores/notif-store";
import type { Notification } from "@/types/notification";
import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSettingsNavigation } from "../Settings/SettingsNavigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { describeNotification } from "./notification-helpers";
import { NotificationIcon } from "./NotificationIcon";

function ToastItem({
  notification,
  adminId,
}: {
  notification: Notification;
  adminId: string;
}) {
  const router = useRouter();
  const confirmLeave = useSettingsNavigation();
  const remove = useNotificationsStore((state) => state.removeToast);
  const { mutate } = useMarkAsRead(adminId);
  const { title, summary, Icon, tone, href, action } =
    describeNotification(notification);

  useEffect(() => {
    const timeout = setTimeout(() => remove(notification.id), 5000);
    return () => clearTimeout(timeout);
  }, [notification.id, remove]);

  return (
    <div className="grid gap-2 rounded-xl border bg-card p-3 shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0" role="status">
          <p className="flex items-center gap-2 font-semibold">
            <NotificationIcon tone={tone} icon={Icon} /> {title}
          </p>
          <p className="break-words text-sm text-muted-foreground">{summary}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          className="size-11 rounded-full"
          aria-label="Fermer l’alerte"
          onClick={() => remove(notification.id)}
        >
          <X aria-hidden className="size-4" />
        </Button>
      </div>
      <Button
        asChild
        variant="outline"
        className="min-h-11 justify-self-start rounded-full"
      >
        <Link
          href={href}
          onNavigate={(event) => {
            function openNotification() {
              remove(notification.id);
              mutate(notification.id, {
                onError: () => toast.error("La notification n’a pas pu être marquée comme lue."),
              });
            }

            if (confirmLeave?.(() => {
              openNotification();
              router.push(href);
            })) event.preventDefault();
            else openNotification();
          }}
        >
          {action}
        </Link>
      </Button>
    </div>
  );
}

export function NotificationToastContainer({ adminId }: { adminId: string }) {
  const toasts = useNotificationsStore((state) => state.toasts);
  if (!toasts.length) return null;
  return (
    <div data-app-toast className="fixed right-3 bottom-28 z-40 grid w-80 max-w-[calc(100vw-1.5rem)] gap-2 sm:right-5">
      {toasts.map((notification) => (
        <ToastItem
          key={notification.id}
          notification={notification}
          adminId={adminId}
        />
      ))}
    </div>
  );
}
