import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { paymentDetailsService, settingsService } from "@/services/settings";
import type { PaymentDetails, UpdatePaymentDetailsDto } from "@/types";
import type { AdminSettings, UpdateSettingsDto } from "@/types/settings";

export const settingsKeys = {
  all: ["settings"] as const,
};

export function useSettings() {
  return useQuery<AdminSettings>({
    queryKey: settingsKeys.all,
    queryFn: () => settingsService.get(),
    // Le nombre de commandes comptées évolue : on ne garde pas de valeur périmée
    staleTime: 0,
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation<AdminSettings, Error, UpdateSettingsDto>({
    mutationFn: (dto) => settingsService.update(dto),
    onSuccess: (updated) => {
      queryClient.setQueryData(settingsKeys.all, updated);
    },
  });
}

const paymentDetailsKey = ["payment-details"] as const;

export function usePaymentDetails() {
  return useQuery<PaymentDetails>({ queryKey: paymentDetailsKey, queryFn: () => paymentDetailsService.get() });
}

export function useUpdatePaymentDetails() {
  const queryClient = useQueryClient();
  return useMutation<PaymentDetails, Error, UpdatePaymentDetailsDto>({
    mutationFn: (dto) => paymentDetailsService.update(dto),
    onSuccess: (updated) => {
      queryClient.setQueryData(paymentDetailsKey, updated);
    },
  });
}
