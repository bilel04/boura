export function slugify(text: string): string {
  return (
    text
      .toString()
      .toLowerCase()
      // Ligatures que la décomposition Unicode ne sépare pas
      .replaceAll('œ', 'oe')
      .replaceAll('æ', 'ae')
      .normalize('NFD')
      .replaceAll(/[\u0300-\u036f]/g, '')
      .replaceAll(/[^a-z0-9\s_-]/g, '')
      .replaceAll(/[\s_-]+/g, '-')
      .replaceAll(/^-|-$/g, '')
  );
}
