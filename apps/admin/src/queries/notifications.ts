import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsService } from "@/services/notifications";

export const notificationKeys = {
  forAdmin: (adminId: string) => ["notifications", adminId] as const,
};

export function useNotificationInbox(adminId: string, open: boolean) {
  return useQuery({
    queryKey: [...notificationKeys.forAdmin(adminId), "inbox"],
    queryFn: notificationsService.inbox,
    enabled: open,
    refetchInterval: open ? 30_000 : false,
    retry: false,
  });
}

export function useNotificationCount(adminId: string) {
  return useQuery({
    queryKey: [...notificationKeys.forAdmin(adminId), "count"],
    queryFn: notificationsService.countUnread,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
}

export function useMarkAsRead(adminId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: notificationsService.markAsRead,
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: notificationKeys.forAdmin(adminId),
      }),
  });
}

export function useMarkAllAsRead(adminId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: notificationsService.markAllAsRead,
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: notificationKeys.forAdmin(adminId),
      }),
  });
}
