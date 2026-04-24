"use client";

import { useState } from "react";
import { CreateBouquetInfoDrawer } from "./CreateBouquetInfoDrawer";
import { AddCompositionsDrawer } from "./AddCompositionsDrawer";

interface CreateBouquetFlowProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

interface CreatedBouquet {
  id: string;
  name: string;
}

export function CreateBouquetFlow({ open, onClose }: CreateBouquetFlowProps) {
  const [createdBouquet, setCreatedBouquet] = useState<CreatedBouquet | null>(
    null,
  );

  // Drawer 1 success → ferme drawer 1, ouvre drawer 2
  function handleInfoSuccess(bouquetId: string, bouquetName: string) {
    setCreatedBouquet({ id: bouquetId, name: bouquetName });
  }

  // Drawer 2 close → reset complet
  function handleCompositionClose() {
    setCreatedBouquet(null);
    onClose();
  }

  return (
    <>
      {/* Drawer 1 — Infos de base */}
      <CreateBouquetInfoDrawer
        open={open && !createdBouquet}
        onClose={onClose}
        onSuccess={handleInfoSuccess}
      />

      {/* Drawer 2 — Compositions (s'ouvre automatiquement après création) */}
      {createdBouquet && (
        <AddCompositionsDrawer
          bouquetId={createdBouquet.id}
          bouquetName={createdBouquet.name}
          open={!!createdBouquet}
          onClose={handleCompositionClose}
        />
      )}
    </>
  );
}
