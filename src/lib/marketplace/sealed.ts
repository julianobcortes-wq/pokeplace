/** Sealed products (booster, blister, box, tin) share the listing flow, not the single-card catalog. */
export const SEALED_SET_ID = "lacrados";
export const SEALED_SUPERTYPE = "Sealed";

export function isSealedProduct(
  row: { supertype?: string | null; setId?: string | null } | null | undefined,
): boolean {
  if (!row) return false;
  return row.supertype === SEALED_SUPERTYPE || row.setId === SEALED_SET_ID;
}

/**
 * A sealed SKU may enter the public catalog only with a published price above zero.
 * Missing, zero, and non-numeric amounts stay private.
 */
export function publishedPrice(amount: unknown): number | null {
  const n = typeof amount === "number" ? amount : typeof amount === "string" && amount.trim() !== "" ? Number(amount) : NaN;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

/** Stable card id for a seller SKU. The original código is stored separately on cards.number. */
export function sealedCardId(sku: string): string {
  const slug = sku
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `lacrado-${slug}`;
}

export function listingSubtitle(input: {
  sealed: boolean;
  setName?: string | null;
  condition?: string | null;
  quantity?: number | null;
}): string {
  if (input.sealed) {
    const qty = Number(input.quantity ?? 0);
    return `Lacrado · ${qty.toLocaleString("pt-BR")} un`;
  }
  return [input.setName, input.condition].filter(Boolean).join(" · ");
}
