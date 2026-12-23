import { api } from "@/lib/api/axios";
import type { CalendarDay, ClosedDay, CreateSlotDto, DeliveryZone, Order, RescheduleOrderDto, Slot, UpdateSlotDto } from "@/types";
import type { Schemas } from "@boura/api-types";

export const slotsService = {
  list: async () => (await api.get<Slot[]>("/admin/slots")).data,
  create: async (dto: CreateSlotDto) => (await api.post<Slot>("/admin/slots", dto)).data,
  update: async (id: string, dto: UpdateSlotDto) => (await api.patch<Slot>(`/admin/slots/${id}`, dto)).data,
  calendar: async (from: string, to: string) =>
    (await api.get<CalendarDay[]>("/admin/slots/calendar", { params: { from, to } })).data,
  setDay: async (id: string, date: string, dto: Schemas["SetSlotDayDto"]) =>
    (await api.put<CalendarDay>(`/admin/slots/${id}/days/${date}`, dto)).data,
  closeDay: async (date: string) => (await api.post<ClosedDay>("/admin/slots/closures", { date })).data,
  reopenDay: async (date: string) => {
    await api.delete(`/admin/slots/closures/${date}`);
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
