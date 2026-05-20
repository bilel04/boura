import { api } from "@/lib/api/axios";
import type { Notification } from "@/types/notification";

export const notificationsService = {
  findUnread: async (): Promise<Notification[]> => {
    const { data } = await api.get<Notification[]>("/admin/notifications");
    return data;
  },

  markAsRead: async (id: string): Promise<void> => {
    await api.patch(`/admin/notifications/${id}/read`);
  },

  markAllAsRead: async (): Promise<void> => {
    await api.patch("/admin/notifications/read-all");
  },
};
