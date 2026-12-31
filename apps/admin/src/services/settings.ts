import { api } from "@/lib/api/axios";
import type { PaymentDetails, UpdatePaymentDetailsDto } from "@/types";
import type { AdminSettings, UpdateSettingsDto } from "@/types/settings";

const BASE = "/admin/settings";

export const settingsService = {
  async get(): Promise<AdminSettings> {
    const { data } = await api.get<AdminSettings>(BASE);
    return data;
  },

  async update(dto: UpdateSettingsDto): Promise<AdminSettings> {
    const { data } = await api.patch<AdminSettings>(BASE, dto);
    return data;
  },
};

export const paymentDetailsService = {
  async get(): Promise<PaymentDetails> {
    const { data } = await api.get<PaymentDetails>("/admin/payment-details");
    return data;
  },

  async update(dto: UpdatePaymentDetailsDto): Promise<PaymentDetails> {
    const { data } = await api.patch<PaymentDetails>("/admin/payment-details", dto);
    return data;
  },
};
