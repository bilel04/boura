'use client';

import { Minus, Plus } from 'lucide-react';

interface QuantityControlProps {
  quantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export function QuantityControl({
  quantity,
  onIncrease,
  onDecrease,
  min = 1,
  max = 99,
  disabled = false,
}: QuantityControlProps) {
  const canDecrease = quantity > min;
  const canIncrease = quantity < max;

  return (
    <div className="inline-flex items-center border border-gray-300 rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={onDecrease}
        disabled={disabled || !canDecrease}
        className="px-3 py-2 hover:bg-gray-100 transition disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Diminuer la quantité"
      >
        <Minus className="w-4 h-4 text-gray-600" />
      </button>

      <div className="px-4 py-2 min-w-[3rem] text-center font-medium text-gray-900 border-x border-gray-300">
        {quantity}
      </div>

      <button
        type="button"
        onClick={onIncrease}
        disabled={disabled || !canIncrease}
        className="px-3 py-2 hover:bg-gray-100 transition disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Augmenter la quantité"
      >
        <Plus className="w-4 h-4 text-gray-600" />
      </button>
    </div>
  );
}