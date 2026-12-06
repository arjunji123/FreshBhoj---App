/**
 * Returns ids of PLACED orders we haven't announced yet. The first load only seeds the set (`seen === null`),
 * so opening the app with existing orders never buzzes.
 */
export function findNewOrderIds(seen: Set<string> | null, orders: ReadonlyArray<{ id: string; status: string }>): string[] {
  if (seen === null) return [];
  return orders.filter((o) => o.status === 'PLACED' && !seen.has(o.id)).map((o) => o.id);
}
