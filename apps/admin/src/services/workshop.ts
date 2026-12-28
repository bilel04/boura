import { api } from "@/lib/api/axios";
import type { Order, Shop, WorkshopDay, WorkshopOrder } from "@/types";
import type { Schemas } from "@boura/api-types";

export const workshopService = {
  day: async (date: string, shop?: Shop) =>
    (await api.get<WorkshopDay>("/admin/workshop", { params: { date, shop } })).data,
  days: async (from: string, shop?: Shop) =>
    (await api.get<Schemas["WorkshopDayCountDto"][]>("/admin/workshop/days", { params: { from, shop } })).data,
  move: async (id: string, dto: Schemas["WorkshopMoveDto"]) =>
    (await api.patch<WorkshopOrder>(`/admin/workshop/orders/${id}/status`, dto)).data,
  setNote: async (orderId: string, note: string) =>
    (await api.patch<Order>(`/admin/orders/${orderId}/workshop-note`, { note })).data,
};
