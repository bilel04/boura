import { api } from "@/lib/api/axios";
import type { CourierCash, CourierStop, CourierTour, Handover, Shop, Tours } from "@/types";
import type { Schemas } from "@boura/api-types";

export const toursService = {
  day: async (date: string, shop: Shop) => (await api.get<Tours>("/admin/tours", { params: { date, shop } })).data,
  days: async (from: string, shop: Shop) =>
    (await api.get<Schemas["TourDayDto"][]>("/admin/tours/days", { params: { from, shop } })).data,
  save: async (dto: Schemas["SaveTourDto"]) => (await api.put<Tours>("/admin/tours", dto)).data,
  load: async (courierId: string) =>
    (await api.get<Schemas["CourierLoadDto"]>(`/admin/tours/couriers/${courierId}/load`)).data,
};

export const handoversService = {
  pending: async () => (await api.get<CourierCash[]>("/admin/cash-handovers/pending")).data,
  create: async (dto: Schemas["CreateHandoverDto"]) =>
    (await api.post<Handover>("/admin/cash-handovers", dto)).data,
};

export const courierService = {
  tour: async () => (await api.get<CourierTour>("/courier/tour")).data,
  send: async (deliveryId: string, kind: "depart" | "deliver" | "fail", body: object) =>
    (await api.post<CourierStop>(`/courier/deliveries/${deliveryId}/${kind}`, body)).data,
};
