import { api } from "@/lib/api/axios";
import type { InboxNotification } from "@/types/notification";

const base = "/admin/notifications";

export const notificationsService = {
  async inbox(): Promise<InboxNotification[]> {
    const { data } = await api.get<InboxNotification[]>(`${base}/inbox`);
    return data;
  },
  async countUnread(): Promise<number> {
    const { data } = await api.get<number>(`${base}/count`);
    return data;
  },
  async markAsRead(id: string): Promise<void> {
    await api.patch(`${base}/${id}/read`);
  },
  async markAllAsRead(): Promise<void> {
    await api.patch(`${base}/read-all`);
  },
};
