import { api } from "@/lib/api/axios";
import type { CalendarDay, ClosedDay, CreateSlotDto, DeliveryZone, Order, RescheduleOrderDto, Shop, Slot, UpdateSlotDto } from "@/types";
import type { Schemas } from "@boura/api-types";

export const slotsService = {
  list: async () => (await api.get<Slot[]>("/admin/slots")).data,
  create: async (dto: CreateSlotDto) => (await api.post<Slot>("/admin/slots", dto)).data,
  update: async (id: string, dto: UpdateSlotDto) => (await api.patch<Slot>(`/admin/slots/${id}`, dto)).data,
  calendar: async (from: string, to: string, shop: Shop) =>
    (await api.get<CalendarDay[]>("/admin/slots/calendar", { params: { from, to, shop } })).data,
  setDay: async (id: string, date: string, dto: Schemas["SetSlotDayDto"]) =>
    (await api.put<CalendarDay>(`/admin/slots/${id}/days/${date}`, dto)).data,
  /** Sans boutique, les deux ferment. */
  closeDay: async ({ date, shop, note }: { date: string; shop?: Shop; note?: string }) =>
    (await api.post<ClosedDay>("/admin/slots/closures", { date, shop, note })).data,
  /** Les commandes d'un jour, à voir avant de le fermer et tant qu'il reste fermé. */
  dayOrders: async (date: string, shop?: Shop) =>
    (await api.get<ClosedDay["orders"]>(`/admin/slots/closures/${date}/orders`, { params: { shop } })).data,
  reopenDay: async ({ date, shop }: { date: string; shop?: Shop }) => {
    await api.delete(`/admin/slots/closures/${date}`, { params: { shop } });
  },
  reschedule: async (orderId: string, dto: RescheduleOrderDto) =>
    (await api.patch<Order>(`/admin/orders/${orderId}/schedule`, dto)).data,
};

export const zonesService = {
  list: async () => (await api.get<DeliveryZone[]>("/admin/delivery-zones")).data,
  create: async (dto: Schemas["CreateDeliveryZoneDto"]) =>
    (await api.post<DeliveryZone>("/delivery-zones", dto)).data,
  update: async (id: string, dto: Schemas["UpdateDeliveryZoneDto"]) =>
    (await api.put<DeliveryZone>(`/delivery-zones/${id}`, dto)).data,
};
