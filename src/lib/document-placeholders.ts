/** Extract placeholder keys like {{employee_name}} from text */
export function extractPlaceholderKeys(text: string): string[] {
  const re = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;
  const found = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    found.add(m[1]!);
  }
  return [...found];
}

export function mergePlaceholderLists(
  fromFile: string[],
  manual: string[]
): string[] {
  return [...new Set([...fromFile, ...manual].map((s) => s.trim()).filter(Boolean))];
}

export function applyPlaceholders(
  template: string,
  values: Record<string, string>
): string {
  return template.replace(
    /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g,
    (_, key: string) => values[key] ?? ""
  );
}

export function formatMoney(amount: unknown, currency = "USD"): string {
  const n =
    typeof amount === "number"
      ? amount
      : amount != null && typeof amount === "object" && "toNumber" in amount
        ? (amount as { toNumber: () => number }).toNumber()
        : Number(amount);
  if (Number.isNaN(n)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return String(n);
  }
}
