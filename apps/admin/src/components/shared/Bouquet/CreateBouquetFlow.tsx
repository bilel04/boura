"use client";

import { FieldError } from "@/components/shared/FieldError";
import { PreviewDialog } from "@/components/shared/Preview/PreviewDialog";
import { SaveError } from "@/components/shared/SaveError";
import { useUnsavedForm } from "@/components/shared/Settings/SettingsNavigation";
import { UnsavedIndicator } from "@/components/shared/UnsavedIndicator";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/useDebounce";
import { ApiError } from "@/lib/api/axios";
import { hasBouquetChanges } from "@/lib/bouquet-changes";
import { formatPrice } from "@/lib/format";
import type { PreviewSource } from "@/lib/preview";
import { useCreateBouquet } from "@/queries/bouquets";
import { useProductSearch } from "@/queries/inventory";
import { createBouquetSchema } from "@/schemas/bouquet.schema";
import type {
  CreateBouquetDto,
  CreateBouquetInput,
} from "@/schemas/bouquet.schema";
import type { InventoryItem } from "@/types/inventory";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronLeft, ExternalLink, Eye, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { BouquetInfoFields } from "./BouquetInfoFields";
import type { PhotoState } from "./ImageUploadField";

interface Props {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
}
interface Line {
  product: InventoryItem;
  quantity: string;
}

const EMPTY: CreateBouquetInput = {
  name: "",
  description: "",
  categoryId: "",
  colorIds: [],
  badge: "",
  status: "available",
  sameDayDelivery: false,
  isFeatured: false,
};

export function CreateBouquetFlow({ open, ...props }: Props) {
  return open ? <BouquetForm {...props} /> : null;
}

function BouquetForm({ onClose, triggerRef }: Omit<Props, "open">) {
  const [step, setStep] = useState<1 | 2>(1);
  const activeStep = useRef(step);
  const stepList = useRef<HTMLOListElement>(null);
  const formBody = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const locked = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [photo, setPhoto] = useState<PhotoState>("empty");
  const [photoBlocked, setPhotoBlocked] = useState(0);
  const [localPhoto, setLocalPhoto] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewSource | null>(null);
  const previewTrigger = useRef<HTMLButtonElement>(null);
  const term = useDebounce(search.trim(), 300);
  const products = useProductSearch(term);
  const mutation = useCreateBouquet();
  const form = useForm<CreateBouquetInput, unknown, CreateBouquetDto>({
    resolver: zodResolver(createBouquetSchema),
    defaultValues: EMPTY,
  });

  const name = form.watch("name");
  const price = form.watch("price");
  const compareAtPrice = form.watch("compareAtPrice");
  const values = useWatch({ control: form.control });
  const unsavedPhoto = photo === "pending" || photo === "uploading";
  const dirty =
    uncertain ||
    unsavedPhoto ||
    hasBouquetChanges(
      EMPTY,
      values as CreateBouquetInput,
      lines.map((line) => ({
        productId: line.product.id,
        quantity: line.quantity,
      })),
    );
  const requestClose = useUnsavedForm({
    dirty,
    uncertain,
    busy: locked,
    close: onClose,
    title,
  });
  const canSkipComposition = price != null && Number.isFinite(price);
  const result = products.data?.pages.flatMap((page) => page.data) ?? [];
  const subtotal =
    lines.reduce(
      (sum, line) =>
        sum +
        Math.round(line.product.price * 100) * Number(line.quantity),
      0,
    ) / 100;

  useEffect(() => {
    if (activeStep.current === step) return;
    activeStep.current = step;
    formBody.current?.scrollTo(0, 0);
    stepList.current?.focus({ preventScroll: true });
  }, [step]);

  function changeQuantity(productId: string, quantity: string) {
    setLines((current) =>
      current.map((line) =>
        line.product.id === productId ? { ...line, quantity } : line,
      ),
    );
  }

  function goBack() {
    if (locked.current) return;
    if (step === 1 || uncertain) {
      requestClose();
      return;
    }
    setError("");
    setSaveError(null);
    setStep(1);
  }

  function add(product: InventoryItem) {
    setLines((current) =>
      current.some((line) => line.product.id === product.id)
        ? current
        : [...current, { product, quantity: "1" }],
    );
    setSearch("");
  }

  // La saisie et la composition en cours, sans validation
  function openPreview() {
    const input = form.getValues();
    const main = input.images?.main;
    setPreview({
      name: input.name,
      description: input.description,
      status: input.status ?? "available",
      price: input.price,
      compareAtPrice: input.compareAtPrice,
      badge: input.badge,
      isFeatured: input.isFeatured === true,
      sameDayDelivery: input.sameDayDelivery === true,
      categoryId: input.categoryId,
      colorIds: input.colorIds ?? [],
      compositions: lines.map((line) => ({
        id: line.product.id,
        quantity: Number(line.quantity) || 0,
        name: line.product.name,
        unitPrice: line.product.price,
      })),
      images: main ? [main] : localPhoto ? [localPhoto] : [],
      photoPending: unsavedPhoto,
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || uncertain) return;
    setError("");
    setSaveError(null);
    if (step === 1) {
      const valid = await form.trigger(undefined, {
        shouldFocus: !unsavedPhoto,
      });
      if (unsavedPhoto) setPhotoBlocked((count) => count + 1);
      else if (valid) setStep(2);
      return;
    }

    const dto = createBouquetSchema.safeParse({
      ...form.getValues(),
      compositions: lines.map((line) => ({
        productId: line.product.id,
        quantity: Number(line.quantity),
      })),
    });
    if (!dto.success) {
      setError(dto.error.issues[0].message);
      return;
    }
    if (dto.data.price === undefined && lines.length === 0) {
      setError(
        "Ajoutez un produit pour calculer le prix ou renseignez un prix à l’étape précédente.",
      );
      return;
    }

    locked.current = true;
    try {
      const saved = await mutation.mutateAsync(dto.data);
      toast.success(`Bouquet créé · ${saved.name}`);
      onClose();
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.statusCode > 0 &&
        err.statusCode < 500
      ) {
        setSaveError(err);
      } else {
        setUncertain(true);
        setError(
          "La création n’a pas pu être confirmée. Vérifiez la liste avant de ressaisir le bouquet.",
        );
      }
    } finally {
      locked.current = false;
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <DialogContent
        data-guarded-form
        showCloseButton={false}
        restoreFocusTo={triggerRef}
        className="flex flex-col gap-0 overflow-hidden bg-card p-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-h-[92dvh] sm:max-w-[640px]"
      >
        <header className="shrink-0 space-y-2 border-b px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 max-sm:bg-herbier-canvas sm:px-6 sm:pt-4">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 rounded-lg text-primary sm:hidden"
              aria-label={
                step === 2 && !uncertain
                  ? "Retour aux informations"
                  : "Retour aux bouquets"
              }
              onClick={goBack}
              disabled={mutation.isPending}
            >
              <ChevronLeft aria-hidden className="size-5" />
            </Button>
            <DialogTitle
              ref={title}
              tabIndex={-1}
              className="flex-1 font-heading text-2xl text-primary outline-none"
            >
              Nouveau bouquet
            </DialogTitle>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="hidden size-11 rounded-lg text-primary sm:inline-flex"
              aria-label="Fermer"
              onClick={requestClose}
              disabled={mutation.isPending}
            >
              <X aria-hidden className="size-5" />
            </Button>
          </div>
          <DialogDescription className="sr-only">
            Étape {step} sur 2 · {step === 1 ? "Informations" : "Composition"}
          </DialogDescription>
          <ol
            ref={stepList}
            tabIndex={-1}
            aria-label="Étapes de création"
            className="flex flex-wrap gap-1.5 rounded-lg text-xs font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <li
              aria-current={step === 1 ? "step" : undefined}
              className="flex items-center gap-1 rounded-full px-2.5 py-1 aria-[current=step]:bg-[var(--secondary-container)]"
            >
              {step === 2 && <Check aria-hidden className="size-3.5" />}
              1. Informations
            </li>
            <li
              aria-current={step === 2 ? "step" : undefined}
              className="rounded-full px-2.5 py-1 aria-[current=step]:bg-[var(--secondary-container)]"
            >
              2. Composition{canSkipComposition ? " (facultative)" : ""}
            </li>
          </ol>
        </header>
        <Form {...form}>
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div
              ref={formBody}
              className="min-h-0 overflow-y-auto overscroll-contain bg-herbier-canvas max-sm:flex-1 p-4 sm:bg-card sm:px-6"
            >
              <fieldset
                className="grid min-w-0 gap-3 rounded-xl border bg-card p-3.5 sm:gap-4 sm:rounded-none sm:border-0 sm:p-0"
                disabled={mutation.isPending || uncertain}
              >
                <legend className="sr-only">
                  {step === 1
                    ? "Informations du bouquet"
                    : "Produits de la composition"}
                </legend>
                {step === 1 ? (
                  <BouquetInfoFields
                    form={form}
                    onPhotoState={setPhoto}
                    onLocalPhoto={setLocalPhoto}
                    photoBlocked={photoBlocked}
                  />
                ) : (
                  <>
                    <div className="order-last space-y-1 border-t pt-2">
                      <p className="font-semibold">{name}</p>
                      <label className="flex flex-wrap items-center gap-2 text-sm">
                        Prix de vente (TND)
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          className="min-h-11 w-32 border-herbier-field"
                          placeholder={subtotal.toFixed(2)}
                          value={price ?? ""}
                          onChange={(event) =>
                            form.setValue(
                              "price",
                              event.target.value === ""
                                ? undefined
                                : Number.parseFloat(event.target.value),
                            )
                          }
                        />
                        {compareAtPrice != null && (
                          <del className="text-muted-foreground">
                            {formatPrice(compareAtPrice)}
                          </del>
                        )}
                      </label>
                      <p className="text-xs text-muted-foreground">
                        {price === undefined
                          ? `Calculé depuis la composition : ${formatPrice(subtotal)}`
                          : "Laisser vide = calculé depuis la composition"}
                      </p>
                    </div>
                    <Input
                      className="min-h-11 border-herbier-field"
                      aria-label="Rechercher un produit"
                      placeholder="Ajouter un produit…"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                    {term.length >= 2 && search.trim() === term && (
                      <div className="space-y-2 rounded-xl border bg-card p-3">
                        {products.isPending && (
                          <p role="status">Recherche en cours…</p>
                        )}
                        {products.isError && (
                          <div>
                            <p role="alert">
                              Impossible de charger les produits.
                            </p>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => products.refetch()}
                            >
                              Réessayer
                            </Button>
                          </div>
                        )}
                        {products.isSuccess && result.length === 0 && (
                          <p>Aucun produit trouvé.</p>
                        )}
                        {result.map((product) => (
                          <div
                            key={product.id}
                            className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
                          >
                            <div>
                              <p>{product.name}</p>
                              <p className="text-sm text-muted-foreground">
                                {product.stockQuantity} en stock ·{" "}
                                {formatPrice(product.price)}
                              </p>
                            </div>
                            {lines.some((line) => line.product.id === product.id) ? (
                              <span className="flex min-h-11 items-center gap-1 px-3 text-sm font-semibold text-primary">
                                <Check aria-hidden className="size-5" /> Ajouté
                              </span>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-11 rounded-full"
                                aria-label={`Ajouter ${product.name}`}
                                onClick={() => add(product)}
                              >
                                Ajouter
                              </Button>
                            )}
                          </div>
                        ))}
                        {products.hasNextPage && (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={products.isFetchingNextPage}
                            onClick={() => products.fetchNextPage()}
                          >
                            Charger plus de produits
                          </Button>
                        )}
                      </div>
                    )}
                    {lines.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {price === undefined
                          ? "Ajoutez les produits qui serviront à calculer le prix."
                          : "La composition est facultative pour un bouquet avec prix saisi."}
                      </p>
                    ) : (
                      <ul className="divide-y rounded-xl border bg-card px-2.5">
                        {lines.map(({ product, quantity }) => (
                          <li
                            key={product.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2"
                          >
                            <div>
                              <p className="font-medium">{product.name}</p>
                              <p className="text-sm text-muted-foreground">
                                {product.stockQuantity} en stock
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="size-11 rounded-lg text-primary"
                                aria-label={`Diminuer la quantité de ${product.name}`}
                                disabled={Number(quantity) <= 1}
                                onClick={() =>
                                  changeQuantity(
                                    product.id,
                                    String(Math.max(1, Number(quantity) - 1)),
                                  )
                                }
                              >
                                <Minus aria-hidden className="size-4" />
                              </Button>
                              <Input
                                type="number"
                                required
                                min={1}
                                step={1}
                                className="min-h-11 w-14 appearance-textfield border-herbier-field px-1 text-center tabular-nums [&::-webkit-inner-spin-button]:appearance-none"
                                aria-label={`Quantité de ${product.name}`}
                                value={quantity}
                                onChange={(event) =>
                                  changeQuantity(product.id, event.target.value)
                                }
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="size-11 rounded-lg text-primary"
                                aria-label={`Augmenter la quantité de ${product.name}`}
                                onClick={() =>
                                  changeQuantity(
                                    product.id,
                                    String(Math.max(1, Number(quantity) + 1)),
                                  )
                                }
                              >
                                <Plus aria-hidden className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="size-11 rounded-lg text-destructive"
                                aria-label={`Retirer ${product.name}`}
                                onClick={() =>
                                  setLines((current) =>
                                    current.filter(
                                      (line) => line.product.id !== product.id,
                                    ),
                                  )
                                }
                              >
                                <Trash2 aria-hidden className="size-4" />
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    {lines.length > 0 && (
                      <p className="text-sm font-medium">
                        Coût des produits · {formatPrice(subtotal)}
                      </p>
                    )}
                  </>
                )}
              </fieldset>
              {error && (
                <div
                  className="mt-3 space-y-1"
                  ref={(node) => {
                    if (uncertain) node?.scrollIntoView?.({ block: "nearest" });
                  }}
                >
                  <FieldError>{error}</FieldError>
                  {uncertain && (
                    <a
                      href="/bouquets"
                      target="_blank"
                      rel="noopener"
                      className="ml-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"
                    >
                      <ExternalLink aria-hidden className="size-4" />
                      Voir la liste dans un nouvel onglet
                    </a>
                  )}
                </div>
              )}
            </div>
            {Boolean(saveError) && <SaveError error={saveError} />}
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
              <UnsavedIndicator visible={dirty && !uncertain} />
              {!uncertain && (
                <Button
                  ref={previewTrigger}
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full text-primary max-sm:w-full"
                  disabled={mutation.isPending}
                  onClick={openPreview}
                >
                  <Eye aria-hidden className="size-4" />
                  Prévisualiser
                </Button>
              )}
              <Button
                type="button"
                variant="neutral"
                className="min-h-11 rounded-full"
                disabled={mutation.isPending}
                onClick={goBack}
              >
                {uncertain
                  ? "Retour aux bouquets"
                  : step === 1
                    ? "Annuler"
                    : "Retour"}
              </Button>
              {!uncertain && (
                <Button
                  type="submit"
                  className="min-h-11 flex-1 rounded-full aria-disabled:opacity-50 sm:flex-none"
                  aria-disabled={mutation.isPending}
                >
                  {mutation.isPending
                    ? "Création…"
                    : step === 1
                      ? "Continuer"
                      : canSkipComposition && lines.length === 0
                        ? "Créer sans composition"
                        : "Créer le bouquet"}
                </Button>
              )}
            </footer>
          </form>
        </Form>
        {preview && (
          <PreviewDialog source={preview} onClose={() => setPreview(null)} restoreFocusTo={previewTrigger} />
        )}
      </DialogContent>
    </Dialog>
  );
}
