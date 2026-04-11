import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import type { Notification } from "@/types/notification";

interface NotificationsState {
  notifications: Notification[];
  toasts: Notification[]; // subset affiché en toast (max 3)

  // Actions
  setInitial: (notifications: Notification[]) => void;
  addNew: (notification: Notification) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  removeToast: (id: string) => void;

  // Computed
  unreadCount: () => number;
}

export const useNotificationsStore = create<NotificationsState>()(
  immer((set, get) => ({
    notifications: [],
    toasts: [],

    setInitial: (notifications) =>
      set((state) => {
        state.notifications = notifications;
      }),

    addNew: (notification) =>
      set((state) => {
        // Prepend — les plus récentes en haut
        state.notifications.unshift(notification);

        // Toast : max 3 simultanés
        if (state.toasts.length < 3) {
          state.toasts.push(notification);
        }
      }),

    markAsRead: (id) =>
      set((state) => {
        const notif = state.notifications.find((n) => n.id === id);
        if (notif && !notif.readBy.includes("me")) {
          notif.readBy.push("me"); // optimistic — le vrai adminId est géré backend
        }
        state.toasts = state.toasts.filter((t) => t.id !== id);
      }),

    markAllAsRead: () =>
      set((state) => {
        state.notifications.forEach((n) => {
          if (!n.readBy.includes("me")) n.readBy.push("me");
        });
        state.toasts = [];
      }),

    removeToast: (id) =>
      set((state) => {
        state.toasts = state.toasts.filter((t) => t.id !== id);
      }),

    unreadCount: () => {
      // "me" = marqueur optimistic côté front, le backend utilise le vrai adminId
      return get().notifications.filter((n) => !n.readBy.includes("me")).length;
    },
  })),
);
