// Puts items in groups. Shared by the readers and builders of the update.

/** The items by their key, the groups and the items in the order in which they come. */
export function groupBy<Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string,
): ReadonlyMap<string, readonly Item[]> {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    const known = groups.get(key);
    if (known === undefined) {
      groups.set(key, [item]);
    } else {
      known.push(item);
    }
  }
  return groups;
}

/** The first order that is not 0: what a sort goes by when items are equal in the ones before. */
export const firstOrder = (...orders: readonly number[]): number =>
  orders.find(order => order !== 0) ?? 0;
