import { api } from "@/lib/api/axios";
import type { CurrentUser } from "@/lib/session";
import type { Schemas } from "@boura/api-types";

export const teamService = {
  list: async () => (await api.get<CurrentUser[]>("/admin/users")).data,
  create: async (dto: Schemas["CreateUserDto"]) =>
    (await api.post<CurrentUser & Pick<Schemas["CreatedUserDto"], "accessEmailSent">>("/admin/users", dto)).data,
  update: async (id: string, dto: Schemas["UpdateUserDto"]) =>
    (await api.patch<CurrentUser>(`/admin/users/${id}`, dto)).data,
};
