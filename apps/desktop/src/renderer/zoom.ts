export const minZoom = 0.1;
export const maxZoom = 2;

export function parseZoom(input: string): number | null {
  const value = input.normalize("NFKC").trim();
  if (!/^\d+(?:\.\d+)?%?$/.test(value)) return null;
  const zoom = Number(value.replace("%", "")) / 100;
  return Number.isFinite(zoom)
    ? Math.min(maxZoom, Math.max(minZoom, zoom))
    : null;
}
