import { expect, test } from "@playwright/test";
import { formatDate } from "../src/lib/format";

test("une date seule reste le même jour, même à l'ouest de Greenwich", () => {
  const { TZ } = process.env;
  process.env.TZ = "America/Toronto";
  try {
    expect(formatDate("2027-01-10")).toBe("10 janvier 2027");
  } finally {
    if (TZ === undefined) delete process.env.TZ;
    else process.env.TZ = TZ;
  }
});
