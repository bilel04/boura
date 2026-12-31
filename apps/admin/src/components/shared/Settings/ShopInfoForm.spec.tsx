import type { AdminShopInfo, ShopInfo } from "@/types/shop-info";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { shopErrors, ShopInfoFields } from "./ShopInfoForm";

const defaults = {
  phone: "+216 27 273 760",
  email: "contact@boura.tn",
  address: "Midoun Center, Midoun\nDjerba, Tunisie",
  hours: "Lundi - Samedi : 9h - 18h",
  instagram: "https://www.instagram.com/boura_by_cha",
  facebook: "https://www.facebook.com/boura",
  houmtSoukActive: "false",
  houmtSoukAddress: "",
  houmtSoukPhone: "",
  houmtSoukHours: "",
  houmtSoukOpeningDate: "2027-01-10",
  houmtSoukOpeningStart: "11:00",
  houmtSoukOpeningEnd: "17:00",
} as ShopInfo;
const info = {
  ...defaults,
  phone: "+216 27 111 111",
  defaults,
  sources: { phone: "database", email: "default", houmtSoukPhone: "default" },
} as unknown as AdminShopInfo;

function Fields() {
  const [draft, setDraft] = useState<Partial<ShopInfo>>({});
  return <ShopInfoFields info={info} draft={draft} onChange={(key, value) => setDraft((all) => ({ ...all, [key]: value }))} />;
}

afterEach(cleanup);

const midoun = () => within(screen.getByRole("group", { name: "Boutique de Midoun" }));
const houmt = () => within(screen.getByRole("group", { name: "Boutique de Houmt Souk" }));
const phone = () => midoun().getByRole("textbox", { name: "Téléphone" });
const href = (name: string) => screen.queryByRole("link", { name: `Tester · ${name}` })?.getAttribute("href");

describe("liens des coordonnées", () => {
  it("suivent la valeur enregistrée", () => {
    render(<Fields />);
    expect(href("Appeler Midoun")).toBe("tel:+21627111111");
    expect(href("WhatsApp Midoun")).toBe(
      `https://wa.me/21627111111?text=${encodeURIComponent("Bonjour Boura, je souhaite commander un bouquet.")}`,
    );
    expect(href("E-mail")).toBe("mailto:contact@boura.tn");
    expect(href("Instagram")).toBe("https://www.instagram.com/boura_by_cha");
    expect(midoun().getByText("Valeur enregistrée")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tester · Appeler Midoun" }).getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("suivent la saisie, mise au format de l'API", () => {
    render(<Fields />);
    fireEvent.change(phone(), { target: { value: "27 111 222" } });
    expect(href("Appeler Midoun")).toBe("tel:+21627111222");
    expect(midoun().getByText("Modifié, pas encore enregistré")).toBeTruthy();
  });

  it("visent la valeur par défaut quand le champ est rétabli", () => {
    render(<Fields />);
    fireEvent.click(midoun().getByRole("button", { name: "Rétablir la valeur par défaut · Téléphone" }));
    expect((phone() as HTMLInputElement).value).toBe("");
    expect(midoun().getByText("Vide : la valeur par défaut reviendra, +216 27 273 760.")).toBeTruthy();
    expect(href("Appeler Midoun")).toBe("tel:+21627273760");
  });

  it("disparaissent quand la valeur est à corriger", () => {
    render(<Fields />);
    fireEvent.change(phone(), { target: { value: "27 273" } });
    expect(href("Appeler Midoun")).toBeUndefined();
    expect(href("WhatsApp Midoun")).toBeUndefined();
    expect(midoun().getAllByText("À corriger avant de tester")).toHaveLength(2);
  });

  it("donnent le numéro de Midoun quand Houmt Souk n'en a pas", () => {
    render(<Fields />);
    expect(href("Appeler Houmt Souk")).toBe("tel:+21627111111");
    expect(href("WhatsApp Houmt Souk")).toContain(encodeURIComponent("Bonjour Boura Houmt Souk,"));
    expect(houmt().getByText("Vide : le site donne le numéro de Midoun.")).toBeTruthy();
    expect(houmt().getByText("Pas encore visible : la boutique n’est pas proposée sur le site.")).toBeTruthy();
    fireEvent.click(houmt().getByRole("checkbox"));
    expect(houmt().getByText("Sur la page Houmt Souk du site.")).toBeTruthy();
  });
});

describe("réponse incomplète de l'API", () => {
  it("s'affiche quand même, champs vides", () => {
    render(<ShopInfoFields info={{ phone: "+216 27 111 111" } as AdminShopInfo} draft={{}} onChange={() => {}} />);
    expect(screen.getByRole("link", { name: "Tester · Appeler Midoun" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Tester · Facebook" })).toBeNull();
  });
});

describe("boutique proposée sur le site", () => {
  const active = {
    ...info,
    houmtSoukActive: "true",
    houmtSoukPhone: "+216 27 222 222",
    houmtSoukAddress: "Houmt Souk, Djerba",
    sources: { houmtSoukPhone: "database", houmtSoukAddress: "database" },
  } as AdminShopInfo;

  it("ne propose pas de vider le téléphone ni l'adresse, et les exige", () => {
    render(<ShopInfoFields info={active} draft={{}} onChange={() => {}} />);
    expect(screen.queryByRole("button", { name: /Rétablir.*(Téléphone|Adresse) de Houmt Souk/ })).toBeNull();
    expect(shopErrors(active, {})).toEqual({});
    expect(Object.keys(shopErrors(active, { houmtSoukPhone: "", houmtSoukAddress: " " }))).toEqual(["houmtSoukAddress", "houmtSoukPhone"]);
  });

  it("les exige dès qu'on coche la boutique", () => {
    render(<Fields />);
    fireEvent.click(houmt().getByRole("checkbox"));
    expect(houmt().getAllByText("Obligatoire tant que la boutique est proposée sur le site.")).toHaveLength(2);
    expect(Object.keys(shopErrors(info, { houmtSoukActive: "true" }))).toHaveLength(2);
  });
});
