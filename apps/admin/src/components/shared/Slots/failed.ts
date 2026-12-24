import { toast } from "sonner";

export const failed = (error: unknown) =>
  toast.error(error instanceof Error ? error.message : "Enregistrement impossible");
