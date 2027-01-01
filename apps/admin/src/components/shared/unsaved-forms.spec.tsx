import { useRef } from "react";
import { api, ApiError } from "@/lib/api/axios";
import { releaseBack } from "@/lib/history-guard";
import { logout } from "@/services/account";
import { bouquetService } from "@/services/bouquets";
import { categoryService } from "@/services/categories";
import { colorService } from "@/services/colors";
import { mediaService } from "@/services/media";
import { inventoryService } from "@/services/inventory";
import { settingsService } from "@/services/settings";
import { shopInfoService } from "@/services/shop-info";
import { useNotificationsStore } from "@/stores/notif-store";
import type { Bouquet } from "@/types/bouquet";
import type { Category } from "@/types/category";
import type { Notification } from "@/types/notification";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useEffect, type ComponentProps, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateBouquetFlow } from "./Bouquet/CreateBouquetFlow";
import { EditBouquetDrawer } from "./Bouquet/EditBouquetDrawer";
import { EditCategoryDrawer } from "./Category/EditCategoryDrawer";
import { NotificationToastContainer } from "./Notification/NotificationToast";
import {
  SettingsNavigationProvider,
  useSettingsNavigation,
  useUnsavedForm, useUnsavedSettings,
} from "./Settings/SettingsNavigation";

const router = { push: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
// Hors de Next, « Link » n'appelle pas « onNavigate »
vi.mock("next/link", () => ({
  default: ({
    href,
    onNavigate,
    children,
    ...props
  }: ComponentProps<"a"> & {
    onNavigate?: (event: { preventDefault(): void }) => void;
  }) => (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        event.preventDefault();
        onNavigate?.({ preventDefault() {} });
      }}
    >
      {children}
    </a>
  ),
}));

window.matchMedia ??= () =>
  ({ matches: false, addEventListener() {}, removeEventListener() {} }) as never;
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollTo ??= () => {};
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
URL.createObjectURL = () => "blob:photo";
URL.revokeObjectURL = () => {};

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const category = (n: number, name: string, slug: string) =>
  ({ id: id(n), name, slug, isActive: true, description: "", imageUrl: "" }) as Category;
const birthday = category(1, "Anniversaire", "anniversaire");
const wedding = category(2, "Mariage", "mariage");
const bouquet = {
  id: id(3),
  name: "Rosée",
  description: "Un bouquet de saison.",
  categoryId: id(2),
  compositions: [],
  colors: [],
  price: 45,
  status: "available",
  images: { main: "https://images.test/rosee.webp" },
} as unknown as Bouquet;
const rose = { id: id(4), name: "Rose rouge", price: 3.5, stockQuantity: 9 };

const create = vi.spyOn(bouquetService, "create");
const update = vi.spyOn(bouquetService, "update");
const updateCategory = vi.spyOn(categoryService, "update");
const offline = new ApiError(0, ["Erreur de connexion au serveur"], "Network Error");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(categoryService, "getAll").mockResolvedValue([birthday, wedding]);
  vi.spyOn(colorService, "getActive").mockResolvedValue([]);
  vi.spyOn(inventoryService, "getAll").mockResolvedValue({
    data: [rose],
    total: 1,
    page: 1,
    totalPages: 1,
  } as never);
  vi.spyOn(settingsService, "get").mockResolvedValue({ settings: [] } as never);
  vi.spyOn(shopInfoService, "get").mockResolvedValue({ phone: "+216 27 273 760" } as never);
  create.mockResolvedValue(bouquet);
  update.mockResolvedValue(bouquet);
  updateCategory.mockResolvedValue(birthday);
});
afterEach(async () => {
  cleanup();
  useNotificationsStore.getState().clear();
  await releaseBack();
});

const menu: { leave?: (navigate: () => void) => boolean } = {};
function Menu() {
  const confirmLeave = useSettingsNavigation()!;
  useEffect(() => {
    menu.leave = confirmLeave;
  }, [confirmLeave]);
  return null;
}
const leave = (navigate: () => void) => menu.leave!(navigate);
function show(window: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SettingsNavigationProvider>
        <Menu />
        <NotificationToastContainer adminId="admin" />
        {window}
      </SettingsNavigationProvider>
    </QueryClientProvider>,
  );
}

const onClose = vi.fn();
const trigger = { current: null };
const creation = () =>
  show(<CreateBouquetFlow open onClose={onClose} triggerRef={trigger} />);
const edition = () =>
  show(<EditBouquetDrawer bouquet={bouquet} onClose={onClose} triggerRef={trigger} />);
async function categoryEdition() {
  show(<EditCategoryDrawer category={birthday} onClose={onClose} />);
  // La liste sert au contrôle « lien déjà utilisé »
  await waitFor(() => expect(categoryService.getAll).toHaveBeenCalled());
  await act(async () => {});
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string | RegExp, value: string) => {
  const input = screen.getByLabelText(label) as HTMLInputElement;
  act(() => input.focus());
  fireEvent.change(input, { target: { value } });
  return input;
};
const question = () => screen.queryByRole("alertdialog");
const tick = () => act(() => new Promise((done) => setTimeout(done, 20)));

async function fillCreation() {
  creation();
  type("Nom du bouquet", "Douceur");
  type("Description", "Roses et eucalyptus.");
  // La liste déroulante Radix se pilote au clavier sous jsdom
  await waitFor(() =>
    expect((screen.getByRole("combobox", { name: "Catégorie" }) as HTMLButtonElement).disabled).toBe(false),
  );
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Catégorie" }), { key: "ArrowDown" });
  fireEvent.keyDown(await screen.findByRole("option", { name: "Mariage" }), { key: "Enter" });
  fireEvent.change(screen.getByLabelText("Prix (TND)"), { target: { value: "45" } });
  click("Continuer");
  await screen.findByLabelText("Rechercher un produit");
}

const EXITS: [string, () => unknown][] = [
  ["la croix", () => click("Fermer")],
  ["Annuler", () => click("Annuler")],
  ["Échap", () => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" })],
  [
    "un clic à côté",
    async () => {
      await tick();
      fireEvent.pointerDown(document.body);
      fireEvent.click(document.body);
    },
  ],
];

describe.each([
  ["création", creation],
  ["modification", edition],
])("%s intacte", (_, open) => {
  it.each(EXITS)("se ferme sans question : %s", async (_, exit) => {
    open();
    await exit();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(question()).toBeNull();
  });
});

describe("création modifiée", () => {
  it.each([
    ...EXITS,
    ["le retour du navigateur", () => window.history.back()],
    ["le menu", () => act(() => void leave(() => router.push("/orders")))],
  ] as [string, () => unknown][])("pose une seule question : %s", async (_, exit) => {
    creation();
    type("Nom du bouquet", "Douceur");
    await exit();
    await screen.findByRole("alertdialog");
    expect(screen.getAllByRole("alertdialog")).toHaveLength(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("pose la question pour une notification, puis l’ouvre après abandon", async () => {
    creation();
    type("Nom du bouquet", "Douceur");
    act(() =>
      useNotificationsStore.getState().addNew({
        id: "n1",
        type: "LOW_STOCK",
        payload: { productName: "Rose", currentStock: 1, threshold: 5 },
      } as unknown as Notification),
    );
    fireEvent.click(screen.getByText("Voir le produit"));
    await screen.findByRole("alertdialog");
    click("Abandonner les modifications");
    expect(onClose).toHaveBeenCalledOnce();
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/inventory?search=Rose"));
  });

  it("« Continuer la saisie » garde l’étape, les champs, les quantités et le focus", async () => {
    await fillCreation();
    type("Rechercher un produit", "ro");
    fireEvent.click(await screen.findByRole("button", { name: "Ajouter Rose rouge" }));
    const quantity = type("Quantité de Rose rouge", "3");
    fireEvent.keyDown(quantity, { key: "Escape" });
    click("Continuer la saisie");
    await waitFor(() => expect(question()).toBeNull());
    expect(quantity.value).toBe("3");
    expect(screen.getByText("Douceur")).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(quantity));
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("photo à confirmer ou en cours d’envoi", () => {
  const choose = () =>
    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
    });

  it("arrête « Continuer »", async () => {
    creation();
    choose();
    click("Continuer");
    expect(await screen.findByText(/Confirmez cette photo/)).toBeTruthy();
    expect(screen.queryByLabelText("Rechercher un produit")).toBeNull();
    expect(document.activeElement).toBe(button("Confirmer la photo"));
  });

  it("arrête « Enregistrer », aussi pendant l’envoi", async () => {
    // La compression ne répond jamais sous jsdom : l’envoi reste en cours
    vi.spyOn(mediaService, "upload").mockReturnValue(new Promise(() => {}));
    show(
      <EditBouquetDrawer
        bouquet={{ ...bouquet, images: {} } as Bouquet}
        onClose={onClose}
        triggerRef={trigger}
      />,
    );
    choose();
    click("Enregistrer");
    expect(await screen.findByText(/Confirmez cette photo/)).toBeTruthy();
    click("Confirmer la photo");
    click("Enregistrer");
    expect(await screen.findByText("Attendez la fin de l’envoi de la photo.")).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });
});

describe("enregistrement", () => {
  it("photo retirée : elle quitte l’écran et n’est plus envoyée", async () => {
    edition();
    click("Retirer la photo");
    expect(screen.queryByRole("button", { name: "Retirer la photo" })).toBeNull();
    expect(button(/Ajouter une photo/)).toBeTruthy();
    expect(screen.getByText("Modifications non enregistrées")).toBeTruthy();
    click("Enregistrer");
    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(update.mock.calls[0][1].images?.main).toBeUndefined();
  });

  it("refusé puis réussi : une requête par essai, saisie identique", async () => {
    update.mockRejectedValueOnce(new ApiError(400, ["Choisissez une catégorie active"], "Bad Request"));
    edition();
    const name = type("Nom du bouquet", "Rosée d’hiver");
    click("Enregistrer");
    expect((await screen.findByRole("alert")).textContent).toContain("Corrigez, puis réessayez.");
    expect(name.value).toBe("Rosée d’hiver");
    click("Enregistrer");
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(update).toHaveBeenCalledTimes(2);
    expect(update.mock.calls[1]).toEqual(update.mock.calls[0]);
  });

  it("sans réponse : la modification propose « Réessayer »", async () => {
    update.mockRejectedValueOnce(offline);
    edition();
    type("Nom du bouquet", "Rosée d’hiver");
    click("Enregistrer");
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeTruthy();
  });

  it("double clic sur « Créer » : une seule requête", async () => {
    create.mockReturnValue(new Promise(() => {}));
    await fillCreation();
    const submit = button("Créer sans composition");
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(create).toHaveBeenCalled());
    fireEvent.click(submit);
    expect(create).toHaveBeenCalledOnce();
  });

  it("création sans réponse : saisie visible, ni « Créer » ni « Réessayer »", async () => {
    create.mockRejectedValue(offline);
    await fillCreation();
    click("Créer sans composition");
    await screen.findByText(/n’a pas pu être confirmée/);
    expect(screen.queryByRole("button", { name: /Créer|Réessayer/ })).toBeNull();
    expect(screen.getByText("Douceur")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Voir la liste/ }).getAttribute("target")).toBe("_blank");
    click("Fermer");
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Quitter et voir la liste" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("lien d’une catégorie", () => {
  const link = (value: string) => type("Lien de la page", value);

  it("changer le nom seul : pas de confirmation, lien absent de l’envoi", async () => {
    await categoryEdition();
    type("Nom", "Anniversaires");
    expect((screen.getByLabelText("Lien de la page") as HTMLInputElement).value).toBe("anniversaire");
    click("Enregistrer");
    await waitFor(() => expect(updateCategory).toHaveBeenCalledOnce());
    expect(question()).toBeNull();
    expect(updateCategory.mock.calls[0][1].slug).toBeUndefined();
  });

  it("changé : rien ne part avant la confirmation, les deux adresses affichées", async () => {
    await categoryEdition();
    link("anniversaires");
    click("Enregistrer");
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("boura.tn/occasions/anniversaire");
    expect(dialog.textContent).toContain("boura.tn/occasions/anniversaires");
    expect(updateCategory).not.toHaveBeenCalled();
    click("Enregistrer avec le nouveau lien");
    await waitFor(() => expect(updateCategory).toHaveBeenCalledOnce());
    expect(updateCategory.mock.calls[0][1].slug).toBe("anniversaires");
  });

  it.each([
    ["", "Indiquez le lien de la page."],
    ["Fête", "Lettres minuscules, chiffres et tirets uniquement"],
    ["mariage", "Ce lien est déjà utilisé par la catégorie « Mariage »."],
  ])("« %s » est refusé sous le champ", async (value, message) => {
    await categoryEdition();
    link(value);
    expect(screen.getByRole("alert").textContent).toContain(message);
    click("Enregistrer");
    await tick();
    expect(updateCategory).not.toHaveBeenCalled();
    expect(question()).toBeNull();
  });

  it("pris côté serveur (409) : message sous le champ, avec le focus", async () => {
    updateCategory.mockRejectedValue(new ApiError(409, ["Ce slug existe déjà"], "Conflict"));
    await categoryEdition();
    const input = link("noel");
    click("Enregistrer");
    fireEvent.click(await screen.findByRole("button", { name: "Enregistrer avec le nouveau lien" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Ce slug existe déjà");
    await waitFor(() => expect(document.activeElement).toBe(input));
  });
});

describe("Réglages", () => {
  const reloadWarned = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };

  function Settings() {
    useUnsavedSettings(true);
    return null;
  }

  it.each([
    ["réussie : pas de seconde alerte du navigateur", undefined, false],
    ["sans réponse : la saisie reste protégée", offline, true],
  ])("déconnexion confirmée et %s", async (_, failure, protectedAfter) => {
    const post = vi.spyOn(api, "post");
    if (failure) post.mockRejectedValue(failure);
    else post.mockResolvedValue({});
    show(<Settings />);
    act(() => void leave(() => void logout()));
    click("Quitter");
    await tick();
    expect(reloadWarned()).toBe(protectedAfter);
    if (protectedAfter) expect(leave(() => {})).toBe(true);
    post.mockRestore();
  });

  function Confirmation({ uncertain }: { readonly uncertain: boolean }) {
    const busy = useRef(false);
    const title = useRef<HTMLHeadingElement>(null);
    useUnsavedForm({ dirty: true, uncertain, page: true, busy, close: () => {}, title });
    return <h1 ref={title}>Confirmation</h1>;
  }

  it("une page sans réponse ne dit pas que rien n’est enregistré", () => {
    show(<Confirmation uncertain />);
    act(() => void leave(() => {}));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog.textContent).toContain("peut-être déjà confirmée");
    expect(dialog.textContent).not.toContain("pas encore été enregistrées");
  });

  it("une page reste protégée après une déconnexion sans réponse", async () => {
    const post = vi.spyOn(api, "post").mockRejectedValue(offline);
    show(<Confirmation uncertain={false} />);
    act(() => void leave(() => void logout()));
    click("Abandonner les modifications");
    await tick();
    expect(reloadWarned()).toBe(true);
    let asked = false;
    act(() => { asked = Boolean(leave(() => {})); });
    expect(asked).toBe(true);
    post.mockRestore();
  });

  it("gardent leurs textes et leur comportement", async () => {
    show(<Settings />);
    const navigate = vi.fn();
    act(() => void leave(navigate));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog.textContent).toContain("Quitter sans enregistrer ?");
    expect(dialog.textContent).toContain("Les modifications seront perdues.");
    click("Garder");
    expect(navigate).not.toHaveBeenCalled();
    act(() => void leave(navigate));
    click("Quitter");
    expect(navigate).toHaveBeenCalledOnce();
  });
});

describe("aperçu depuis un formulaire", () => {
  const preview = () => screen.queryByRole("dialog", { name: "Aperçu — non publié" });
  const open = async () => {
    const opener = button("Prévisualiser");
    act(() => opener.focus());
    fireEvent.click(opener);
    await screen.findByRole("dialog", { name: "Aperçu — non publié" });
    await tick();
    return opener;
  };

  it.each([
    ["son bouton", () => click("Retour à la saisie")],
    ["Échap", () => fireEvent.keyDown(document.activeElement!, { key: "Escape" })],
    ["le retour du navigateur", () => window.history.back()],
  ] as [string, () => unknown][])("fermé par %s : saisie et focus intacts, rien d’écrit", async (_, close) => {
    edition();
    type("Nom du bouquet", "Rosée d’été");
    const opener = await open();

    await act(async () => void close());

    await waitFor(() => expect(preview()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
    expect((screen.getByLabelText("Nom du bouquet") as HTMLInputElement).value).toBe("Rosée d’été");
    expect(question()).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("revient à la même étape de la création, sans rien créer", async () => {
    await fillCreation();
    await open();
    click("Retour à la saisie");
    await waitFor(() => expect(preview()).toBeNull());
    expect(screen.getByLabelText("Rechercher un produit")).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
  });

  it("s’ouvre sur une fiche incomplète, sans validation", async () => {
    creation();
    await open();
    expect(screen.getAllByText("À remplir : le nom, la description.").length).toBeGreaterThan(0);
    click("Retour à la saisie");
    await waitFor(() => expect(preview()).toBeNull());
    expect(screen.queryByText(/au moins 2 caractères/)).toBeNull();
  });

  it("signale la photo pas encore confirmée, sans l’envoyer", async () => {
    const upload = vi.spyOn(mediaService, "upload");
    creation();
    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: { files: [new File(["x"], "photo.png", { type: "image/png" })] },
    });
    await open();
    expect(
      screen.getAllByText("Photo pas encore confirmée. Confirmez-la avant d’enregistrer.").length,
    ).toBeGreaterThan(0);
    expect(upload).not.toHaveBeenCalled();
  });
});
