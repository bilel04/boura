"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { InventoryItem } from "@/types/inventory";
import { StockBar } from "./StockBar";
import dynamic from "next/dynamic";

const UpdateStockDrawer = dynamic(
  () => import("./UpdateStockDrawer").then((mod) => mod.UpdateStockDrawer),
  {
    ssr: false,
  },
);
interface InventoryTableProps {
  items: InventoryItem[];
}

interface DrawerState {
  item: InventoryItem | null;
  mode: "update" | "restock";
}

function isLowOrOut(item: InventoryItem): boolean {
  return (
    item.stockQuantity === 0 || item.stockQuantity <= item.stockAlertThreshold
  );
}

export function InventoryTable({ items }: InventoryTableProps) {
  const [dialog, setDialog] = useState<DrawerState>({
    item: null,
    mode: "update",
  });

  function openUpdate(item: InventoryItem) {
    setDialog({ item, mode: "update" });
  }

  function openRestock(item: InventoryItem) {
    setDialog({ item, mode: "restock" });
  }

  function closeDialog() {
    setDialog({ item: null, mode: "update" });
  }

  if (items.length === 0) {
    return (
      <div
        className="rounded-xl border bg-white py-16 text-center text-sm text-gray-400"
        style={{ animation: "fade-in-scale 0.3s ease both" }}
      >
        Aucun article trouvé
      </div>
    );
  }

  return (
    <>
      <div
        className="rounded-xl border bg-white overflow-hidden"
        style={{ animation: "fade-in-scale 0.25s ease both" }}
      >
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50 hover:bg-gray-50">
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[2%]">
                #
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[21%]">
                Détails produit
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[21%]">
                État du stock
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[14%]">
                Prix unitaire
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[16%]">
                Valeur du stock
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[12%] text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {items.map((item, index) => (
              <TableRow
                key={item.id}
                className="hover:bg-gray-50/60 transition-colors"
                style={{
                  animation: "fade-in-up 0.35s ease both",
                  animationDelay: `${Math.min(index * 40, 400)}ms`,
                }}
              >
                <TableCell>
                  <p className="font-semibold text-gray-900 text-sm">
                     {index + 1}
                  </p>
                </TableCell>

                {/* Détails produit */}
                <TableCell>
                  <p className="font-semibold text-gray-900 text-sm">
                    {item.name}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {item.description}
                  </p>
                </TableCell>

                {/* État du stock */}
                <TableCell>
                  <StockBar item={item} />
                </TableCell>

                {/* Prix unitaire */}
                <TableCell>
                  <span className="text-sm font-medium text-gray-800">
                    {formatPrice(item.price)}
                  </span>
                </TableCell>

                {/* Valeur totale du stock */}
                <TableCell>
                  <span className="text-sm font-medium text-gray-800">
                    {formatPrice(item.price * item.stockQuantity)}
                  </span>
                </TableCell>

                {/* Actions */}
                <TableCell className="text-right">
                  {isLowOrOut(item) ? (
                    <Button
                      size="sm"
                      onClick={() => openRestock(item)}
                      className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold uppercase tracking-wide"
                    >
                      Réapprovisionner
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openUpdate(item)}
                      className="text-xs font-semibold uppercase tracking-wide border-gray-300 hover:border-[#2d5f3f] hover:text-[#2d5f3f]"
                    >
                      Mettre à jour
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <UpdateStockDrawer
        item={dialog.item}
        mode={dialog.mode}
        open={dialog.item !== null}
        onClose={closeDialog}
      />
    </>
  );
}
