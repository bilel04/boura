"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { useNotificationCount } from "@/queries/notifications";
import { Bell } from "lucide-react";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { NotificationPanel } from "./NotificationPanel";

export function NotificationBell() {
  const { data } = useSession();
  const admin = data?.user;
  if (!admin || admin.role !== "ADMIN" || admin.mustChangePassword) return null;
  return <AdminNotificationBell key={admin.id} adminId={admin.id} />;
}

function AdminNotificationBell({ adminId }: { adminId: string }) {
  const [open, setOpen] = useState(false);
  const unread = useNotificationCount(adminId).data ?? 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="relative size-11 rounded-full"
          aria-label={
            unread
              ? `Notifications · ${unread} non lue${unread === 1 ? "" : "s"}`
              : "Notifications"
          }
        >
          <Bell aria-hidden className="size-5" />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-xs font-semibold text-white"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </DialogTrigger>
      {open && (
        <NotificationPanel
          adminId={adminId}
          open={open}
          unread={unread}
          onClose={() => setOpen(false)}
        />
      )}
    </Dialog>
  );
}
