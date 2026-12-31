import type { Order } from "@/types";
import { ApiError } from "@/lib/api/axios";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RecordPaymentDialog } from "./OrderPaymentsPanel";

const recordPayment = vi.fn();
vi.mock("@/queries/payments", () => ({
  useRecordPayment: () => ({ mutateAsync: recordPayment, isPending: false }),
  useRecordDeposit: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useOrderPayments: () => ({}),
}));

const order = { id: "o1", orderNumber: "BR-1", shop: "MIDOUN", finalAmount: 60, paidAmount: 0, deliveryPrice: 0 } as Order;

afterEach(cleanup);

describe("encaissement sans réponse", () => {
  it("renvoie la même saisie, sous le même identifiant", async () => {
    recordPayment.mockRejectedValueOnce(new ApiError(0, ["coupure"], "Network", "/payments")).mockResolvedValueOnce({});
    const onClose = vi.fn();
    render(<RecordPaymentDialog order={order} kind="payment" triggerRef={{ current: null }} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Encaisser" }));
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [[first], [second]] = recordPayment.mock.calls;
    expect(first.requestId).toBeTruthy();
    expect(second).toEqual(first);
  });
});
