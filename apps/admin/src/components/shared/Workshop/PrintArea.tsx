import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { formatHour, formatShortDay } from "@/lib/format";
import type { Shop, WorkshopOrder } from "@/types";
import { useEffect } from "react";
import { createPortal } from "react-dom";

export type PrintJob = { kind: "card" | "sheet"; order: WorkshopOrder };

export const reference = (order: WorkshopOrder) => order.orderNumber.split("-").pop();

/** Plus le mot est long, plus il s'écrit petit ; au-delà d'une face, il continue au verso. */
const cardSize = (length: number) => (length <= 120 ? "12pt" : length <= 200 ? "10pt" : "9pt");

/** Seul ce bloc sort de l'imprimante ; il disparaît une fois la fenêtre d'impression fermée. */
export function PrintArea({ job, shop, onDone }: { readonly job: PrintJob; readonly shop: Shop; readonly onDone: () => void }) {
  useEffect(() => {
    window.addEventListener("afterprint", onDone, { once: true });
    window.print();
    return () => window.removeEventListener("afterprint", onDone);
  }, [job, onDone]);

  const { kind, order } = job;
  return createPortal(
    <div className="print-area">
      {kind === "card" ? (
        <div className="print-card" style={{ fontSize: cardSize(order.cardMessage?.length ?? 0) }}>
          {order.recipientName && <p>Pour {order.recipientName}</p>}
          <p className="whitespace-pre-wrap break-words py-1">{order.cardMessage}</p>
          {order.signature && <p className="text-right">De la part de {order.signature}</p>}
        </div>
      ) : (
        <div className="space-y-2 text-sm">
          <p className="text-xs font-semibold tracking-wide uppercase">Fiche de préparation</p>
          <h2 className="text-2xl font-bold">
            n° {reference(order)}
            {order.slotStart && ` · avant ${formatHour(order.slotStart)}`}
          </h2>
          <p>
            {formatShortDay(order.date)} ·{" "}
            {order.deliveryType === "MAGASIN"
              ? `Retrait · Boutique de ${SHOP_LABELS[shop]}`
              : `Livraison${order.deliveryZone ? ` · ${order.deliveryZone}` : ""}`}
            {order.recipientName && ` · pour ${order.recipientName}`}
          </p>
          {order.lines.map((line, index) => (
            <div key={index}>
              <p className="font-bold">{line.name} × {line.quantity}</p>
              <p>Par bouquet : {line.composition.map((stem) => `${stem.quantity} ${stem.name}`).join(", ")}</p>
            </div>
          ))}
          {order.workshopNote && <p>Consigne : {order.workshopNote}</p>}
        </div>
      )}
    </div>,
    document.body,
  );
}
