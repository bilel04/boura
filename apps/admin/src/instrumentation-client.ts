// Exécuté par Next.js avant l'application.
import { z } from "zod";

// Zod compile ses validateurs avec `eval`, que la politique de sécurité interdit
z.config({ jitless: true });
