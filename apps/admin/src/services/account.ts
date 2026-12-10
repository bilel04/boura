import { api } from "@/lib/api/axios";
import type { ChangePasswordInput } from "@/schemas/auth.schema";

export async function changePassword(
  values: Pick<ChangePasswordInput, "currentPassword" | "newPassword">,
) {
  await api.patch("/auth/change-password", values);
}
