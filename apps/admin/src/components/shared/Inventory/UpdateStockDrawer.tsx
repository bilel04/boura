"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateStockFormSchema, type UpdateStockFormDto } from "@/schemas/inventory.schema";
import { useUpdateStock } from "@/queries/inventory";
import { InventoryItem } from "@/types/inventory";
import { PackagePlus, RefreshCw } from "lucide-react";

interface UpdateStockDrawerProps {
  item: InventoryItem | null;
  mode: "update" | "restock";
  open: boolean;
  onClose: () => void;
}

export function UpdateStockDrawer({
  item,
  mode,
  open,
  onClose,
}: UpdateStockDrawerProps) {
  const mutation = useUpdateStock(item?.id ?? "", mode);

  const form = useForm<UpdateStockFormDto>({
    resolver: zodResolver(updateStockFormSchema),
    values: { stockQuantity: item?.stockQuantity ?? 0 },
  });

  function handleSubmit(dto: UpdateStockFormDto) {
    mutation.mutate(dto, {
      onSuccess: () => {
        form.reset();
        onClose();
      },
    });
  }

  const isRestock = mode === "restock";

  const errorMessage = mutation.isError
    ? mutation.error instanceof Error
      ? mutation.error.message
      : "Une erreur est survenue."
    : null;

  if (!item) return null;

  return (
    <Drawer open={open} onOpenChange={(v) => !v && onClose()}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-sm">
          <DrawerHeader className="text-left pb-2">
            {/* Icon + title */}
            <div className="flex items-center gap-3 mb-1">
              <div
                className={`rounded-full p-2 ${
                  isRestock ? "bg-red-100" : "bg-[#eaf1ec]"
                }`}
              >
                {isRestock ? (
                  <PackagePlus
                    className="h-5 w-5 text-red-600"
                    style={{ animation: "scale-in 0.3s ease both" }}
                  />
                ) : (
                  <RefreshCw
                    className="h-5 w-5 text-[#277475]"
                    style={{ animation: "scale-in 0.3s ease both" }}
                  />
                )}
              </div>
              <DrawerTitle
                className={isRestock ? "text-red-600" : "text-[#277475]"}
              >
                {isRestock
                  ? "Réapprovisionner le stock"
                  : "Mettre à jour le stock"}
              </DrawerTitle>
            </div>

            {/* Product info */}
            <div
              className="rounded-lg bg-gray-50 border border-gray-100 px-4 py-3 space-y-1"
              style={{ animation: "fade-in-up 0.3s ease both", animationDelay: "0.05s" }}
            >
              <p className="text-sm font-semibold text-gray-900">{item.name}</p>
              <p className="text-xs text-gray-400">{item.description}</p>
              <div className="flex items-center gap-3 pt-0.5">
                <span className="text-xs text-gray-500">
                  Stock actuel :{" "}
                  <span
                    className={`font-semibold ${
                      isRestock ? "text-red-500" : "text-gray-800"
                    }`}
                  >
                    {item.stockQuantity} unités
                  </span>
                </span>
                <span className="text-gray-300">·</span>
                <span className="text-xs text-gray-500">
                  Seuil :{" "}
                  <span className="font-semibold text-gray-800">
                    {item.stockAlertThreshold} unités
                  </span>
                </span>
              </div>
            </div>
          </DrawerHeader>

          <div
            className="px-4 pb-2"
            style={{ animation: "fade-in-up 0.3s ease both", animationDelay: "0.1s" }}
          >
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="stockQuantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {isRestock
                          ? "Nouvelle quantité après réapprovisionnement"
                          : "Nouvelle quantité"}
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          placeholder={
                            isRestock
                              ? `Min. recommandé : ${item.stockAlertThreshold + 1}`
                              : "Ex : 200"
                          }
                          {...field}
                          onChange={(e) => {
                            const val = e.target.value;
                            field.onChange(val === "" ? "" : parseInt(val, 10));
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {errorMessage && (
                  <p className="text-xs text-red-500">{errorMessage}</p>
                )}

                <DrawerFooter className="px-0 pt-2">
                  <Button
                    type="submit"
                    disabled={mutation.isPending}
                    className={
                      isRestock
                        ? "bg-red-600 hover:bg-red-700 text-white w-full"
                        : "bg-[#277475] hover:bg-[#234d32] text-white w-full"
                    }
                  >
                    {mutation.isPending
                      ? "Enregistrement..."
                      : isRestock
                      ? "Réapprovisionner"
                      : "Mettre à jour"}
                  </Button>
                  <DrawerClose asChild>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={onClose}
                      disabled={mutation.isPending}
                      className="w-full"
                    >
                      Annuler
                    </Button>
                  </DrawerClose>
                </DrawerFooter>
              </form>
            </Form>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}