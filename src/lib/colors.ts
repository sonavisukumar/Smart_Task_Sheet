/** For people and clients. All are dark enough for white initials. */
const PALETTE = [
  "#6941e0", "#0f7f8c", "#c2410c", "#b4236a", "#1d6fd1", "#3c7d22", "#8f5a00", "#8e3bb8", "#475590", "#b3372f",
];

/** Colors go by the order things were added, so renaming, sorting or filtering never changes them. */
export function assignColors(rows: { id: string; created_at: string }[]): Map<string, string> {
  const order = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  return new Map(order.map((row, i) => [row.id, PALETTE[i % PALETTE.length]]));
}
