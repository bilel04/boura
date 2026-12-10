import { Button } from "@/components/ui/button";
import type { InboxNotification } from "@/types/notification";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSettingsNavigation } from "../Settings/SettingsNavigation";
import { describeNotification, notificationTime } from "./notification-helpers";

export function NotificationDetail({
  notification,
  onNavigate,
}: {
  notification: InboxNotification;
  onNavigate: () => void;
}) {
  const router = useRouter();
  const confirmLeave = useSettingsNavigation();
  const { fields, href, action } = describeNotification(notification);
  return (
    <div className="grid gap-4">
      <time
        dateTime={notification.createdAt}
        className="text-sm text-muted-foreground"
      >
        {notificationTime(notification.createdAt)}
      </time>
      <dl className="divide-y rounded-xl border bg-card px-3">
        {fields.map(([label, value]) => (
          <div
            key={label}
            className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="break-words font-medium sm:text-right">{value}</dd>
          </div>
        ))}
      </dl>
      <Button
        asChild
        className="min-h-11 w-full rounded-full sm:w-auto sm:justify-self-start"
      >
        <Link
          href={href}
          onNavigate={(event) => {
            onNavigate();
            if (confirmLeave?.(() => router.push(href))) event.preventDefault();
          }}
        >
          {action}
        </Link>
      </Button>
    </div>
  );
}
