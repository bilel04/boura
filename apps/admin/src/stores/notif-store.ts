import { create } from "zustand";
import type { Notification } from "@/types/notification";

interface NotificationsState {
  toasts: Notification[];
  addNew: (notification: Notification) => void;
  removeToast: (id: string) => void;
  clear: () => void;
}

export const useNotificationsStore = create<NotificationsState>((set) => ({
  toasts: [],
  addNew: (notification) =>
    set((state) => ({
      toasts: state.toasts.some((toast) => toast.id === notification.id)
        ? state.toasts
        : [notification, ...state.toasts].slice(0, 3),
    })),
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    })),
  clear: () => set({ toasts: [] }),
}));
