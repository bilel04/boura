import type { Role } from "@/types";

const HOMES: Record<Role, string> = { ADMIN: "/dashboard", FLEURISTE: "/workshop", COURIER: "/tour" };

/** La première page d'un compte : une fleuriste n'a que l'atelier, un livreur que sa tournée. */
export const homeFor = (role: Role) => HOMES[role];
