/** Pick readable text on top of a hex background (WCAG-ish luminance). */
export function contrastTextOnHex(hex: string): string {
  const raw = hex.replace("#", "").trim();
  if (raw.length !== 6) return "#111827";
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 186 ? "#111827" : "#FFFFFF";
}
