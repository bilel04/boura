import type { Schemas } from "@boura/api-types";

// Les formes de l'API viennent de son contrat (`pnpm api:types`) : un champ se change
// dans le backend, jamais ici. Ne restent écrits à la main que les états propres à l'écran.

// ─── Orders ─────────────────────────────────────────────────────────────────

export type Order = Schemas["AdminOrderDto"];
export type OrderItem = Schemas["OrderLineDto"];
export type OrderPayment = Schemas["OrderPaymentDto"];
export type Refund = Schemas["RefundDto"];
export type CreateRefundDto = Schemas["CreateRefundDto"];
export type OrdersResponse = Schemas["PaginatedOrdersDto"];
export type OrderStatusHistory = Schemas["OrderStatusEventDto"];

export type OrderStatus = Schemas["OrderStatus"];
export type PaymentStatus = Schemas["PaymentStatus"];
export type PaymentMethod = Schemas["PaymentMethod"];
export type Transfer = Schemas["TransferDto"];
export type PaymentDetails = Schemas["PaymentDetailsDto"];
export type UpdatePaymentDetailsDto = Schemas["UpdatePaymentDetailsDto"];
export type PaymentType = Schemas["PaymentType"];
export type DeliveryType = Schemas["DeliveryType"];
export type OrderSource = Schemas["OrderSource"];
export type WorkshopDay = Schemas["WorkshopDayDto"];
export type WorkshopOrder = Schemas["WorkshopOrderDto"];
export type Role = Schemas["Role"];
export type CourierTour = Schemas["CourierTourDto"];
export type CourierStop = Schemas["CourierStopDto"];
export type FailureReason = Schemas["FailureReason"];
export type Tours = Schemas["ToursDto"];
export type TourOrder = Schemas["TourOrderDto"];
export type CourierCash = Schemas["CourierCashDto"];
export type Handover = Schemas["HandoverDto"];
export type ProductType = Schemas["ProductType"];

export interface OrderFilters {
  status?: OrderStatus | "";
  paymentStatus?: PaymentStatus | "";
  search?: string;
  deliveryDateFrom?: string;
  deliveryDateTo?: string;
  refundPending?: boolean;
  toDeliver?: boolean;
  shop?: Schemas["Shop"];
  clientRequestId?: string;
  page?: number;
  limit?: number;
}

// ─── Requêtes ────────────────────────────────────────────────────────────────

export type UpdateOrderStatusDto = Schemas["UpdateStatusDto"];
export type ApplyDiscountDto = Schemas["ApplyDiscountDto"];
export type CreateOrderPaymentDto = Schemas["CreateOrderPaymentDto"];
export type CreateDepositDto = Schemas["CreateDepositDto"];
export type CreateDraftOrderDto = Schemas["CreateDraftOrderDto"];
export type ConfirmDraftWithItemsDto = Schemas["ConfirmDraftWithItemsDto"];
export type CreateWalkInOrderDto = Schemas["CreateWalkInOrderDto"];

export type DeliveryZone = Schemas["DeliveryZoneDto"];
export type Slot = Schemas["SlotDto"];
export type CreateSlotDto = Schemas["CreateSlotDto"];
export type UpdateSlotDto = Schemas["UpdateSlotDto"];
export type CalendarDay = Schemas["CalendarDayDto"];
export type CalendarSlot = Schemas["CalendarSlotDto"];
export type ClosedDay = Schemas["ClosedDayDto"];
export type RescheduleOrderDto = Schemas["RescheduleOrderDto"];

// ─── Dashboard et encaissements ──────────────────────────────────────────────

export type DashboardStats = Schemas["DashboardStatsDto"];
export type WeeklySale = Schemas["WeeklySaleDto"];
export type RecentOrder = Schemas["RecentOrderDto"];
export type PaymentHistoryItem = Schemas["PaymentHistoryItemDto"];
export type DailyPaymentItem = Schemas["DailyPaymentItemDto"];
export type DailyPaymentsSummary = Schemas["DailyPaymentsSummaryDto"];

export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
}

export type Shop = Schemas["Shop"];
