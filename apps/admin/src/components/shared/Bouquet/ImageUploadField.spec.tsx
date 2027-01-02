import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageUploadField } from "./ImageUploadField";

let finishUpload = () => {};
vi.mock("@/hooks/useImageUpload", () => ({
  useImageUpload: () => {
    const [isUploading, setUploading] = useState(false);
    const upload = () => {
      setUploading(true);
      return new Promise<{ url: string }>((resolve) => {
        finishUpload = () => {
          setUploading(false);
          resolve({ url: "https://images.test/a.webp" });
        };
      });
    };
    return { upload, isUploading, progress: "uploading", error: null };
  },
}));
URL.createObjectURL = () => "blob:photo";
URL.revokeObjectURL = () => {};
afterEach(cleanup);

function Form() {
  const [value, setValue] = useState("");
  return (
    <>
      <ImageUploadField value={value} onChange={setValue} onClear={() => setValue("")} />
      <input aria-label="Nom" />
    </>
  );
}

function sendPhoto() {
  render(<Form />);
  fireEvent.change(document.querySelector('input[type="file"]')!, {
    target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirmer la photo" }));
}

describe("focus à la fin de l’envoi d’une photo", () => {
  it("reste dans le champ en cours de saisie", async () => {
    sendPhoto();
    const name = screen.getByLabelText("Nom");
    act(() => name.focus());
    await act(async () => finishUpload());
    expect(document.activeElement).toBe(name);
  });

  it("suit la zone si l’on n’est pas parti ailleurs", async () => {
    sendPhoto();
    await act(async () => finishUpload());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Retirer la photo" }));
  });
});
