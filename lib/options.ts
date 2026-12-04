/** Per-drink customisation: milk, cold foam and ice. */

export const MILKS = [
  { id: "entera", label: "Entera", surcharge: 0 },
  { id: "deslactosada", label: "Deslactosada", surcharge: 0 },
  { id: "light", label: "Light", surcharge: 0 },
  { id: "coco", label: "Coco", surcharge: 0 },
  { id: "avena", label: "Avena", surcharge: 15 },
  { id: "almendra", label: "Almendra", surcharge: 15 },
] as const;

export type MilkId = (typeof MILKS)[number]["id"];

export const COLD_FOAM_PRICE = 15;

export interface DrinkOptions {
  milk: MilkId;
  coldFoam: boolean;
  ice: boolean;
}

export const DEFAULT_OPTIONS: DrinkOptions = {
  milk: "entera",
  coldFoam: false,
  ice: true,
};

export const milkById = (id: MilkId) =>
  MILKS.find((milk) => milk.id === id) ?? MILKS[0];

/** Extra charged on top of the product's base price, per unit. */
export function optionsSurcharge(options?: DrinkOptions): number {
  const safe = options ?? DEFAULT_OPTIONS;
  return milkById(safe.milk).surcharge + (safe.coldFoam ? COLD_FOAM_PRICE : 0);
}

/**
 * Identifies a cart line. The same drink ordered with different options is a
 * separate line, so quantity changes must address this rather than the
 * product id.
 */
export function lineKey(productId: string, options?: DrinkOptions): string {
  const safe = options ?? DEFAULT_OPTIONS;
  return [
    productId,
    safe.milk,
    safe.coldFoam ? "foam" : "nofoam",
    safe.ice ? "ice" : "noice",
  ].join("|");
}

/** Human-readable options, e.g. "Avena · Cold foam · Sin hielo". */
export function optionsSummary(options?: DrinkOptions): string {
  const safe = options ?? DEFAULT_OPTIONS;
  const parts: string[] = [milkById(safe.milk).label];
  if (safe.coldFoam) parts.push("Cold foam");
  parts.push(safe.ice ? "Con hielo" : "Sin hielo");
  return parts.join(" · ");
}
