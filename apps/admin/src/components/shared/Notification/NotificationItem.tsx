import type { InboxNotification } from "@/types/notification";
import { describeNotification, notificationTime } from "./notification-helpers";

export function NotificationItem({
  notification,
  onOpen,
}: {
  notification: InboxNotification;
  onOpen: () => void;
}) {
  const { title, summary, Icon, color } = describeNotification(notification);
  return (
    <button
      type="button"
      data-notification-id={notification.id}
      onClick={onOpen}
      className={`flex min-h-11 w-full gap-3 rounded-lg px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${notification.isRead ? "hover:bg-muted" : "bg-[var(--secondary-container)] hover:bg-[var(--secondary-container)]/70"}`}
    >
      <span
        aria-hidden
        className={`grid size-8 shrink-0 place-items-center rounded-full bg-card ${color}`}
      >
        <Icon className="size-4" />
      </span>
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="font-semibold">{title}</span>
        <span className="break-words text-sm text-muted-foreground">
          {summary}
        </span>
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <time dateTime={notification.createdAt}>
            {notificationTime(notification.createdAt)}
          </time>
          <span
            className={notification.isRead ? "" : "font-semibold text-primary"}
          >
            {notification.isRead ? "Lu" : "Non lu"}
          </span>
        </span>
      </span>
    </button>
  );
}
