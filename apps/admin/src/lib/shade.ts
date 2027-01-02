/** Écart perçu entre deux codes `#RRGGBB` (CIE76, D65) : 0 = identiques. */
export function shadeDistance(a: string, b: string): number {
  const [first, second] = [toLab(a), toLab(b)];
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

// En dessous, deux pastilles se confondent à l'écran d'un téléphone
const CLOSE_SHADE = 10;

/** La couleur active la plus voisine, si elle l'est assez pour qu'on s'y trompe. */
export function nearestShade<T extends { id: string; hex: string; isActive: boolean }>(
  color: T,
  colors: readonly T[],
): T | undefined {
  let nearest: T | undefined;
  let distance = CLOSE_SHADE;
  for (const other of colors) {
    if (other.id === color.id || !other.isActive) continue;
    const candidate = shadeDistance(color.hex, other.hex);
    if (candidate < distance) {
      nearest = other;
      distance = candidate;
    }
  }
  return nearest;
}

function toLab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const f = (value: number) => (value > 0.008856 ? Math.cbrt(value) : 7.787 * value + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
