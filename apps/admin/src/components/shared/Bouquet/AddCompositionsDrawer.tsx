"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api/axios";
import { bouquetKeys } from "@/queries/bouquets";
import type { InventoryItem } from "@/types/inventory";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Layers,
  Loader2,
  Minus,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useState } from "react";

interface CompositionLine {
  productId: string;
  productName: string;
  quantity: number;
}

interface AddCompositionsDrawerProps {
  readonly bouquetId: string;
  readonly bouquetName: string;
  readonly open: boolean;
  readonly onClose: () => void;
}

// ─── Queries / Mutations ─────────────────────────────────────────────────────

function useProductSearch(query: string) {
  return useQuery<InventoryItem[]>({
    queryKey: ["products", "search", query],
    queryFn: async () => {
      const { data } = await api.get("/admin/products", {
        params: { search: query, limit: 8 },
      });
      return data.data;
    },
    enabled: query.length >= 2,
    staleTime: 30_000,
  });
}

function useAddComposition(bouquetId: string) {
  return useMutation<void, Error, { productId: string; quantity: number }>({
    mutationFn: async (dto) => {
      await api.post(`/admin/bouquets/${bouquetId}/compositions`, dto);
    },
  });
}

function useRemoveComposition(bouquetId: string) {
  return useMutation<void, Error, string>({
    mutationFn: async (productId) => {
      await api.delete(
        `/admin/bouquets/${bouquetId}/compositions/${productId}`,
      );
    },
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AddCompositionsDrawer({
  bouquetId,
  bouquetName,
  open,
  onClose,
}: AddCompositionsDrawerProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<CompositionLine[]>([]);
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());

  const { data: results = [], isFetching } = useProductSearch(search);
  const addMutation = useAddComposition(bouquetId);
  const removeMutation = useRemoveComposition(bouquetId);

  // ── Gestion liste locale ────────────────────────────────────────────────────

  function selectProduct(product: InventoryItem) {
    const already = lines.find((l) => l.productId === product.id);
    if (already) return;
    setLines((prev) => [
      ...prev,
      { productId: product.id, productName: product.name, quantity: 1 },
    ]);
    setSearch("");
  }

  function setQty(productId: string, qty: number) {
    if (qty < 1) return;
    setLines((prev) =>
      prev.map((l) =>
        l.productId === productId ? { ...l, quantity: qty } : l,
      ),
    );
  }

  function removeLine(productId: string) {
    setLines((prev) => prev.filter((l) => l.productId !== productId));
  }

  // ── Sauvegarde une ligne ────────────────────────────────────────────────────

  async function saveLine(line: CompositionLine) {
    setSavingIds((prev) => new Set(prev).add(line.productId));
    try {
      await addMutation.mutateAsync({
        productId: line.productId,
        quantity: line.quantity,
      });
      removeLine(line.productId);
    } finally {
      setSavingIds((prev) => {
        const next = new Set(prev);
        next.delete(line.productId);
        return next;
      });
    }
  }

  // ── Tout sauvegarder et fermer ──────────────────────────────────────────────

  async function saveAllAndClose() {
    await Promise.all(lines.map(saveLine));
    queryClient.invalidateQueries({ queryKey: bouquetKeys.lists() });
    onClose();
  }

  function handleClose() {
    if (lines.length === 0) {
      queryClient.invalidateQueries({ queryKey: bouquetKeys.lists() });
      onClose();
    } else {
      saveAllAndClose();
    }
  }

  const hasUnsaved = lines.length > 0;

  return (
    <Drawer open={open} onOpenChange={(v) => !v && handleClose()}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-md">
          <DrawerHeader className="text-left pb-2">
            <div
              className="flex items-center gap-3 mb-1"
              style={{ animation: "fade-in-up 0.3s ease both" }}
            >
              <div className="rounded-full bg-[#eaf1ec] p-2">
                <Layers
                  className="h-5 w-5 text-[#2d5f3f]"
                  style={{ animation: "scale-in 0.3s ease both" }}
                />
              </div>
              <div>
                <DrawerTitle className="text-[#2d5f3f]">
                  Compositions
                </DrawerTitle>
                <p className="text-xs text-gray-400 mt-0.5">
                  Étape 2 sur 2 —{" "}
                  <span className="font-medium text-gray-600">
                    {bouquetName}
                  </span>
                </p>
              </div>
            </div>

            {/* Step indicator */}
            <div
              className="flex gap-1.5 mt-2"
              style={{
                animation: "fade-in 0.4s ease both",
                animationDelay: "0.1s",
              }}
            >
              <div className="h-1 flex-1 rounded-full bg-[#2d5f3f]" />
              <div className="h-1 flex-1 rounded-full bg-[#2d5f3f]" />
            </div>
          </DrawerHeader>

          <div
            className="px-4 pb-2 overflow-y-auto max-h-[72vh] space-y-4"
            style={{
              animation: "fade-in-up 0.3s ease both",
              animationDelay: "0.1s",
            }}
          >
            {/* Search produit */}
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-gray-700">
                Rechercher un produit
              </p>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Ex : Rose Rouge, Eucalyptus..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
                {isFetching && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 animate-spin" />
                )}
              </div>

              {/* Résultats */}
              {search.length >= 2 && results.length > 0 && (
                <div
                  className="rounded-lg border bg-white shadow-sm overflow-hidden"
                  style={{ animation: "fade-in-scale 0.2s ease both" }}
                >
                  {results.map((product) => {
                    const alreadyAdded = lines.some(
                      (l) => l.productId === product.id,
                    );
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => selectProduct(product)}
                        disabled={alreadyAdded}
                        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 transition-colors border-b last:border-0 disabled:opacity-40"
                      >
                        <div className="text-left">
                          <p className="text-sm font-medium text-gray-900">
                            {product.name}
                          </p>
                          <p className="text-xs text-gray-400">
                            Stock : {product.stockQuantity} — {product.unit}
                          </p>
                        </div>
                        {alreadyAdded ? (
                          <CheckCircle2 className="h-4 w-4 text-[#2d5f3f]" />
                        ) : (
                          <Plus className="h-4 w-4 text-gray-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {search.length >= 2 && !isFetching && results.length === 0 && (
                <p className="text-xs text-gray-400 text-center py-2">
                  Aucun produit trouvé
                </p>
              )}
            </div>

            {/* Liste des compositions en attente */}
            {lines.length > 0 && (
              <div
                className="space-y-2"
                style={{ animation: "fade-in-up 0.3s ease both" }}
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-700">À ajouter</p>
                  <Badge variant="secondary" className="text-xs">
                    {lines.length}
                  </Badge>
                </div>

                {lines.map((line, index) => (
                  <div
                    key={line.productId}
                    className="flex items-center gap-3 rounded-lg border bg-gray-50 px-3 py-2.5"
                    style={{
                      animation: "fade-in-up 0.25s ease both",
                      animationDelay: `${index * 30}ms`,
                    }}
                  >
                    {/* Nom */}
                    <p className="flex-1 text-sm font-medium text-gray-800 truncate">
                      {line.productName}
                    </p>

                    {/* Quantité */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setQty(line.productId, line.quantity - 1)
                        }
                        className="h-6 w-6 rounded-md border bg-white flex items-center justify-center hover:border-[#2d5f3f] transition-colors"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQty(line.productId, line.quantity + 1)
                        }
                        className="h-6 w-6 rounded-md border bg-white flex items-center justify-center hover:border-[#2d5f3f] transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    {/* Supprimer */}
                    <button
                      type="button"
                      onClick={() => removeLine(line.productId)}
                      className="text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {lines.length === 0 && search.length < 2 && (
              <div className="text-center py-8 text-sm text-gray-400">
                Recherchez un produit pour l&apos;ajouter à la composition
              </div>
            )}
          </div>

          <DrawerFooter className="px-4 pt-2 pb-4">
            <Button
              type="button"
              onClick={saveAllAndClose}
              disabled={addMutation.isPending}
              className="bg-[#2d5f3f] hover:bg-[#234d32] text-white w-full"
            >
              {addMutation.isPending
                ? "Enregistrement..."
                : hasUnsaved
                  ? `Enregistrer ${lines.length} composition${lines.length > 1 ? "s" : ""} et terminer`
                  : "Terminer"}
            </Button>
            {hasUnsaved && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  queryClient.invalidateQueries({
                    queryKey: bouquetKeys.lists(),
                  });
                  onClose();
                }}
                className="w-full text-gray-400 text-xs"
              >
                Ignorer et terminer sans enregistrer
              </Button>
            )}
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
