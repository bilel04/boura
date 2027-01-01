import type { Role } from "@/types";

const HOMES: Record<Role, string> = { ADMIN: "/dashboard", FLEURISTE: "/workshop", COURIER: "/tour" };

const HOME_LABELS: Record<Role, string> = { ADMIN: "Tableau de bord", FLEURISTE: "Atelier", COURIER: "Ma tournée" };

export const homeLabelFor = (role: Role) => HOME_LABELS[role];

/** La première page d'un compte : une fleuriste n'a que l'atelier, un livreur que sa tournée. */
export const homeFor = (role: Role) => HOMES[role];
