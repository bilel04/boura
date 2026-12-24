import type { Role } from "@/types";

/** La première page d'un compte : une fleuriste n'a que l'atelier. */
export const homeFor = (role: Role) => (role === "ADMIN" ? "/dashboard" : "/workshop");
