"use client";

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
import { formatPrice } from "@/lib/format";
import { useCreateBouquet } from "@/queries/bouquets";
import { useProductSearch } from "@/queries/inventory";
import { createBouquetSchema } from "@/schemas/bouquet.schema";
import type {
  CreateBouquetDto,
  CreateBouquetInput,
} from "@/schemas/bouquet.schema";
import type { InventoryItem } from "@/types/inventory";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { BouquetInfoFields } from "./BouquetInfoFields";

interface Props {
  readonly open: boolean;
  readonly onClose: () => void;
}
interface Line {
  product: InventoryItem;
  quantity: string;
}

export function CreateBouquetFlow({ open, onClose }: Props) {
  return open ? <BouquetForm onClose={onClose} /> : null;
}

function BouquetForm({ onClose }: Pick<Props, "onClose">) {
  const [step, setStep] = useState(1);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const locked = useRef(false);
  const term = useDebounce(search.trim(), 300);
  const products = useProductSearch(term);
  const mutation = useCreateBouquet();
  const form = useForm<CreateBouquetInput, unknown, CreateBouquetDto>({
    resolver: zodResolver(createBouquetSchema),
    defaultValues: {
      name: "",
      description: "",
      categoryId: "",
      colorIds: [],
      badge: "",
      status: "available",
      sameDayDelivery: false,
      isFeatured: false,
    },
  });

  const name = form.watch("name");
  const price = form.watch("price");
  const compareAtPrice = form.watch("compareAtPrice");
  const result = products.data?.pages.flatMap((page) => page.data) ?? [];
  const subtotal =
    lines.reduce(
      (sum, line) =>
        sum +
        Math.round(Number(line.product.price) * 100) * Number(line.quantity),
      0,
    ) / 100;

  function close() {
    if (!locked.current) onClose();
  }

  function add(product: InventoryItem) {
    setLines((current) =>
      current.some((line) => line.product.id === product.id)
        ? current
        : [...current, { product, quantity: "1" }],
    );
    setSearch("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || uncertain) return;
    setError("");
    if (step === 1) {
      if (await form.trigger(undefined, { shouldFocus: true })) setStep(2);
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
        setError(err.message);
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
        if (!open) close();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-2xl"
      >
        <header className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <DialogTitle className="text-2xl text-primary">
              Nouveau bouquet
            </DialogTitle>
            <DialogDescription>
              Étape {step} sur 2 · {step === 1 ? "Informations" : "Composition"}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-full"
            onClick={close}
            disabled={mutation.isPending}
          >
            Fermer
          </Button>
        </header>
        <Form {...form}>
          <form onSubmit={submit} className="grid gap-4">
            <fieldset
              className="grid gap-4"
              disabled={mutation.isPending || uncertain}
            >
              <legend className="sr-only">
                {step === 1
                  ? "Informations du bouquet"
                  : "Produits de la composition"}
              </legend>
              {step === 1 ? (
                <BouquetInfoFields form={form} />
              ) : (
                <>
                  <div className="rounded-xl border bg-card p-4">
                    <p className="font-semibold">{name}</p>
                    <p className="text-sm">
                      Prix de vente · {formatPrice(price ?? subtotal)}
                      {compareAtPrice != null && (
                        <del className="ml-2 text-muted-foreground">
                          {formatPrice(compareAtPrice)}
                        </del>
                      )}
                    </p>
                  </div>
                  <Input
                    className="min-h-11 border-herbier-field"
                    aria-label="Rechercher un produit"
                    placeholder="Rechercher un produit…"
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
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11 rounded-full"
                            aria-label={`Ajouter ${product.name}`}
                            disabled={lines.some(
                              (line) => line.product.id === product.id,
                            )}
                            onClick={() => add(product)}
                          >
                            Ajouter
                          </Button>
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
                    <ul className="divide-y rounded-xl border bg-card px-3">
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
                            <Input
                              type="number"
                              required
                              min={1}
                              step={1}
                              className="min-h-11 w-20 border-herbier-field"
                              aria-label={`Quantité de ${product.name}`}
                              value={quantity}
                              onChange={(event) =>
                                setLines((current) =>
                                  current.map((line) =>
                                    line.product.id === product.id
                                      ? {
                                          ...line,
                                          quantity: event.target.value,
                                        }
                                      : line,
                                  ),
                                )
                              }
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              className="min-h-11"
                              aria-label={`Retirer ${product.name}`}
                              onClick={() =>
                                setLines((current) =>
                                  current.filter(
                                    (line) => line.product.id !== product.id,
                                  ),
                                )
                              }
                            >
                              Retirer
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
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <footer className="flex flex-wrap justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full"
                disabled={mutation.isPending}
                onClick={
                  step === 1 || uncertain
                    ? close
                    : () => {
                        setError("");
                        setStep(1);
                      }
                }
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
                  className="min-h-11 rounded-full"
                  disabled={mutation.isPending}
                >
                  {mutation.isPending
                    ? "Création…"
                    : step === 1
                      ? "Continuer"
                      : "Créer le bouquet"}
                </Button>
              )}
            </footer>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
