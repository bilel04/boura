import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "./csp";

describe("cadres", () => {
  it("n'ouvre le cadre qu'à la page d'aperçu, et à l'admin seulement", () => {
    expect(contentSecurityPolicy({ nonce: "n" })).toContain("frame-ancestors 'none'");
    expect(contentSecurityPolicy({ nonce: "n", framed: true })).toContain("frame-ancestors 'self'");
  });
});
