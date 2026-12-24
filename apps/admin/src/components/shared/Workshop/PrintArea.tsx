import type { WorkshopOrder } from "@/types";
import { useEffect } from "react";
import { createPortal } from "react-dom";

export type PrintJob = { kind: "card" | "sheet"; order: WorkshopOrder };

export const reference = (order: WorkshopOrder) => order.orderNumber.split("-").pop();

/** Plus le mot est long, plus il s'écrit petit ; au-delà d'une face, il continue au verso. */
const cardSize = (length: number) => (length <= 120 ? "12pt" : length <= 200 ? "10pt" : "9pt");

/** Seul ce bloc sort de l'imprimante ; il disparaît une fois la fenêtre d'impression fermée. */
export function PrintArea({ job, onDone }: { readonly job: PrintJob; readonly onDone: () => void }) {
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
          <h2 className="text-lg font-bold">Fiche de préparation · n° {reference(order)}</h2>
          <p>
            {order.date.split("-").reverse().join("/")}
            {order.slotStart && ` · avant ${order.slotStart}`} ·{" "}
            {order.deliveryType === "MAGASIN" ? "Retrait" : "Livraison"}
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
