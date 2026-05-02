export class PaymentHistoryItemDto {
  id!: string;
  amount!: number;
  paymentMethod!: string;
  paymentType!: string;
  paymentStatus!: string;
  notes?: string;
  paidAt!: Date;
}

export class DailyPaymentItemDto {
  id!: string;
  orderNumber!: string;
  customerName!: string;
  customerPhone!: string;
  status!: string;
  paymentStatus!: string;
  paymentMethod!: string;
  paymentType!: string;
  totalAmount!: number;
  finalAmount!: number;
  paidAmount!: number;
  depositAmount!: number;
  remainingAmount!: number;
  paymentLabel!: string;
  deliveryType!: string;
  deliveryDate!: Date;
  paymentHistory!: PaymentHistoryItemDto[];
}

export class DailyPaymentsSummaryDto {
  date!: string;
  totalOrders!: number;
  totalCollected!: number;
  fullyPaid!: number;
  partiallyPaid!: number;
  orders!: DailyPaymentItemDto[];
}
