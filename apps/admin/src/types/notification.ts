import type { Schemas } from "@boura/api-types";

export type NotificationType = Schemas["NotificationType"];
export type NewOrderPayload = Schemas["NewOrderPayloadDto"];
export type OrderCancelledPayload = Schemas["OrderCancelledPayloadDto"];
export type LowStockPayload = Schemas["LowStockPayloadDto"];
export type DraftOrderConfirmedPayload = Schemas["DraftOrderConfirmedPayloadDto"];
export type EmailFailedPayload = Schemas["EmailFailedPayloadDto"];
export type DeliveryAlertPayload = Schemas["DeliveryAlertPayloadDto"];
export type NotificationPayload = Schemas["NotificationDto"]["payload"];
export type Notification = Schemas["NotificationDto"];
export type InboxNotification = Schemas["InboxNotificationDto"];
