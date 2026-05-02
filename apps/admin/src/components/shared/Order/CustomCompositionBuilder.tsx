"use client";

import { useDebounce } from "@/hooks/useDebounce";
import { formatPrice } from "@/lib/format";
import { useCategories } from "@/queries/categories";
import { useProductSearch } from "@/queries/inventory";
import {
  saveBouquetSchema,
  type CompositionItemFormValues,
  type SaveBouquetFormValues,
  type WalkInItemsFormValues
} from "@/schemas/order.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookmarkPlus, ChevronDown, Loader2, Package, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

// ─── Types ────────────────────────────────────────────────────────────────────

export type CustomOrderItem = WalkInItemsFormValues["items"][number] & {
  productType: "CUSTOM";
  customComposition: CompositionItemFormValues[];
};

interface ProductResult {
  id: string;
  name: string;
  price: number;
  unit: string;
}

// ─── Schema local (métadonnées de l'item) ─────────────────────────────────────

const customItemMetaSchema = z.object({
  bouquetName: z.string().min(1, "Le nom de l'article est requis"),
  unitPrice: z
    .number({ error: "Le prix est requis" })
    .positive("Le prix doit être supérieur à 0"),
  quantity: z
    .number({ error: "La quantité est requise" })
    .int()
    .min(1, "Minimum 1"),
});

type CustomItemMetaValues = z.infer<typeof customItemMetaSchema>;

// ─── ProductAutocomplete ──────────────────────────────────────────────────────

interface ProductAutocompleteProps {
  readonly onSelect: (product: ProductResult) => void;
  readonly excludeIds: string[];
}

function ProductAutocomplete({ onSelect, excludeIds }: ProductAutocompleteProps) {
  const [inputValue, setInputValue] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const debouncedQ = useDebounce(inputValue, 300);
  const containerRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isFetchingNextPage, fetchNextPage, hasNextPage } =
    useProductSearch(debouncedQ);

  const allResults = data?.pages.flatMap((p) => p.data) ?? [];
  const filtered = allResults.filter((p) => !excludeIds.includes(p.id));

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const el = observerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  function handleSelect(product: ProductResult) {
    onSelect(product);
    setInputValue("");
    setIsOpen(false);
  }

  const showDropdown = isOpen && debouncedQ.length >= 2;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative w-full">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant pointer-events-none" />
        <input
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Rechercher un produit..."
          className="w-full h-10 rounded-md border border-border bg-background pl-11 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        {inputValue && (
          <button
            type="button"
            onClick={() => {
              setInputValue("");
              setIsOpen(false);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {inputValue.length > 0 && inputValue.length < 2 && (
        <p className="text-xs text-on-surface-variant mt-1 pl-1">
          Tapez au moins 2 caractères
        </p>
      )}

      {showDropdown && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg max-h-56 overflow-y-auto">
          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-on-surface-variant">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Recherche...
            </div>
          )}

          {!isLoading && filtered.length === 0 && (
            <div className="py-4 text-center text-xs text-on-surface-variant">
              Aucun résultat pour « {debouncedQ} »
            </div>
          )}

          {!isLoading &&
            filtered.map((product) => (
              <button
                key={product.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelect(product)}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-container transition-colors text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-md bg-surface-container border border-outline-variant flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4 text-on-surface-variant opacity-40" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-on-surface truncate">{product.name}</p>
                  <p className="text-xs text-primary font-medium">
                    {formatPrice(product.price)} / {product.unit}
                  </p>
                </div>
              </button>
            ))}

          <div ref={observerRef} className="h-1" />

          {isFetchingNextPage && (
            <div className="flex justify-center py-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-on-surface-variant" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── CompositionProductRow ────────────────────────────────────────────────────

interface CompositionProductRowProps {
  readonly item: CompositionItemFormValues;
  readonly onQuantityChange: (qty: number) => void;
  readonly onUnitPriceChange: (price: number) => void;
  readonly onRemove: () => void;
}

function CompositionProductRow({
  item,
  onQuantityChange,
  onUnitPriceChange,
  onRemove,
}: CompositionProductRowProps) {
  return (
    <div className="flex items-center gap-2 p-2.5 border border-outline-variant rounded-lg bg-surface-container/30 text-sm">
      <p className="flex-1 min-w-0 text-sm font-medium text-on-surface truncate">
        {item.productName}
      </p>

      <div className="flex items-center gap-1 shrink-0">
        <input
          type="number"
          min={0}
          step="0.01"
          value={item.unitPrice}
          onChange={(e) => onUnitPriceChange(Number(e.target.value))}
          className="w-20 h-7 px-2 text-xs border border-outline-variant rounded text-right focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <span className="text-xs text-on-surface-variant">TND</span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onQuantityChange(Math.max(1, item.quantity - 1))}
          className="w-6 h-6 rounded border border-outline-variant flex items-center justify-center hover:bg-surface-container transition-colors text-on-surface-variant text-sm leading-none cursor-pointer"
        >
          −
        </button>
        <span className="w-5 text-center text-sm font-medium text-on-surface">
          {item.quantity}
        </span>
        <button
          type="button"
          onClick={() => onQuantityChange(item.quantity + 1)}
          className="w-6 h-6 rounded border border-outline-variant flex items-center justify-center hover:bg-surface-container transition-colors text-on-surface-variant text-sm leading-none cursor-pointer"
        >
          +
        </button>
      </div>

      <span className="text-xs font-semibold text-primary w-16 text-right shrink-0">
        {formatPrice(item.unitPrice * item.quantity)}
      </span>

      <button
        type="button"
        onClick={onRemove}
        className="text-on-surface-variant hover:text-error transition-colors cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

// ─── SaveAsBouquetPanel ───────────────────────────────────────────────────────

type SaveBouquetErrors = Partial<Record<keyof SaveBouquetFormValues, string>>;

interface SaveAsBouquetPanelProps {
  readonly value: SaveBouquetFormValues | undefined;
  readonly onChange: (v: SaveBouquetFormValues | undefined) => void;
  readonly errors: SaveBouquetErrors;
}

function SaveAsBouquetPanel({ value, onChange, errors }: SaveAsBouquetPanelProps) {
  const { data: categories, isLoading } = useCategories();
  const enabled = value !== undefined;

  function toggle() {
    onChange(enabled ? undefined : { name: "", categoryId: "" });
  }

  function handleField(field: keyof SaveBouquetFormValues, val: string | number) {
    onChange({ ...(value ?? { name: "", categoryId: "" }), [field]: val });
  }

  return (
    <div className="border border-outline-variant rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={toggle}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <BookmarkPlus className="w-4 h-4 text-primary" />
          Sauvegarder comme bouquet
        </span>
        <ChevronDown
          className={`w-4 h-4 text-on-surface-variant transition-transform duration-200 ${
            enabled ? "rotate-180" : ""
          }`}
        />
      </button>

      {enabled && (
        <div className="px-3 pb-3 pt-2 space-y-3 border-t border-outline-variant bg-surface-container/30">
          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">
              Nom du bouquet *
            </label>
            <input
              value={value?.name ?? ""}
              onChange={(e) => handleField("name", e.target.value)}
              placeholder="Ex: Bouquet romantique"
              className="input-field w-full"
            />
            {errors.name && (
              <p className="text-error text-xs mt-1">{errors.name}</p>
            )}
          </div>

          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">
              Catégorie *
            </label>
            <select
              value={value?.categoryId ?? ""}
              onChange={(e) => handleField("categoryId", e.target.value)}
              disabled={isLoading}
              className="input-field w-full"
            >
              <option value="">
                {isLoading ? "Chargement..." : "Sélectionner une catégorie"}
              </option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <p className="text-error text-xs mt-1">{errors.categoryId}</p>
            )}
          </div>

          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">
              Description{" "}
              <span className="text-on-surface-variant">(optionnel)</span>
            </label>
            <input
              value={value?.description ?? ""}
              onChange={(e) => handleField("description", e.target.value)}
              placeholder="Ex: Bouquet de roses rouges et lys blancs"
              className="input-field w-full"
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CustomCompositionBuilder ─────────────────────────────────────────────────

interface CustomCompositionBuilderProps {
  readonly onAdd: (item: CustomOrderItem) => void;
}

export function CustomCompositionBuilder({ onAdd }: CustomCompositionBuilderProps) {
  const [composition, setComposition] = useState<CompositionItemFormValues[]>([]);
  const [saveBouquet, setSaveBouquet] = useState<SaveBouquetFormValues | undefined>(undefined);
  const [compositionError, setCompositionError] = useState<string | null>(null);
  const [saveBouquetErrors, setSaveBouquetErrors] = useState<SaveBouquetErrors>({});

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
    reset,
  } = useForm<CustomItemMetaValues>({
    resolver: zodResolver(customItemMetaSchema),
    defaultValues: { bouquetName: "", quantity: 1, unitPrice: 0 },
  });

  const calculatedTotal = composition.reduce(
    (sum, p) => sum + p.unitPrice * p.quantity,
    0,
  );

  // Synchronise unitPrice avec le total calculé quand la composition change
  useEffect(() => {
    setValue("unitPrice", Number(calculatedTotal.toFixed(2)));
  }, [calculatedTotal, setValue]);

  const excludeIds = composition.map((c) => c.productId);

  function handleProductSelect(product: ProductResult) {
    setCompositionError(null);
    setComposition((prev) => [
      ...prev,
      {
        productId: product.id,
        productName: product.name,
        quantity: 1,
        unitPrice: product.price,
      },
    ]);
  }

  function handleQuantityChange(index: number, qty: number) {
    setComposition((prev) =>
      prev.map((item, i) => (i === index ? { ...item, quantity: qty } : item)),
    );
  }

  function handleUnitPriceChange(index: number, price: number) {
    setComposition((prev) =>
      prev.map((item, i) => (i === index ? { ...item, unitPrice: price } : item)),
    );
  }

  function handleRemoveProduct(index: number) {
    setComposition((prev) => prev.filter((_, i) => i !== index));
  }

  function validateAndAdd(meta: CustomItemMetaValues) {
    if (composition.length === 0) {
      setCompositionError("Ajoutez au moins un produit à la composition");
      return;
    }
    setCompositionError(null);

    if (saveBouquet !== undefined) {
      const result = saveBouquetSchema.safeParse(saveBouquet);
      if (!result.success) {
        const fieldErrors: SaveBouquetErrors = {};
        for (const issue of result.error.issues) {
          const field = issue.path[0] as keyof SaveBouquetFormValues;
          if (!fieldErrors[field]) fieldErrors[field] = issue.message;
        }
        setSaveBouquetErrors(fieldErrors);
        return;
      }
      setSaveBouquetErrors({});
    }

    onAdd({
      productType: "CUSTOM",
      bouquetId: undefined,
      bouquetName: meta.bouquetName,
      unitPrice: meta.unitPrice,
      quantity: meta.quantity,
      thumbnail: undefined,
      customComposition: composition,
      saveBouquet,
    });

    reset({ bouquetName: "", quantity: 1, unitPrice: 0 });
    setComposition([]);
    setSaveBouquet(undefined);
    setSaveBouquetErrors({});
  }

  return (
    <div className="space-y-4 p-4 border border-primary/20 rounded-lg bg-primary/5">
      {/* Recherche produits */}
      <div>
        <label className="text-xs font-medium text-on-surface-variant mb-1.5 block">
          Ajouter des produits
        </label>
        <ProductAutocomplete onSelect={handleProductSelect} excludeIds={excludeIds} />
        {compositionError && (
          <p className="text-error text-xs mt-1">{compositionError}</p>
        )}
      </div>

      {/* Liste des produits sélectionnés */}
      {composition.length > 0 && (
        <div className="space-y-1.5">
          {composition.map((item, index) => (
            <CompositionProductRow
              key={item.productId}
              item={item}
              onQuantityChange={(qty) => handleQuantityChange(index, qty)}
              onUnitPriceChange={(price) => handleUnitPriceChange(index, price)}
              onRemove={() => handleRemoveProduct(index)}
            />
          ))}
          <div className="flex justify-between px-1 text-xs text-on-surface-variant">
            <span>Coût estimé</span>
            <span className="font-semibold text-on-surface">
              {formatPrice(calculatedTotal)}
            </span>
          </div>
        </div>
      )}

      {/* Métadonnées de l'article */}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="text-xs text-on-surface-variant mb-1 block">
            Nom de l'article dans la commande *
          </label>
          <input
            {...register("bouquetName")}
            placeholder="Ex: Bouquet mariage"
            className="input-field w-full"
          />
          {errors.bouquetName && (
            <p className="text-error text-xs mt-1">{errors.bouquetName.message}</p>
          )}
        </div>
        <div>
          <label className="text-xs text-on-surface-variant mb-1 block">
            Prix de vente (TND) *
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            {...register("unitPrice", { valueAsNumber: true })}
            className="input-field w-full"
          />
          {errors.unitPrice && (
            <p className="text-error text-xs mt-1">{errors.unitPrice.message}</p>
          )}
        </div>
        <div>
          <label className="text-xs text-on-surface-variant mb-1 block">
            Quantité *
          </label>
          <input
            type="number"
            min={1}
            {...register("quantity", { valueAsNumber: true })}
            className="input-field w-full"
          />
          {errors.quantity && (
            <p className="text-error text-xs mt-1">{errors.quantity.message}</p>
          )}
        </div>
      </div>

      {/* Sauvegarder comme bouquet */}
      <SaveAsBouquetPanel
        value={saveBouquet}
        onChange={setSaveBouquet}
        errors={saveBouquetErrors}
      />

      {/* Ajouter à la commande */}
      <button
        type="button"
        onClick={handleSubmit(validateAndAdd)}
        className="btn-primary w-full cursor-pointer"
      >
        Ajouter à la commande
      </button>
    </div>
  );
}
