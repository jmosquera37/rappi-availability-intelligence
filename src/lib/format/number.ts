export function formatNumber(value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat("es-CO", {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}
