/**
 * Pure helper of the « La séance » sheet: move a kept exercise one step among the kept ones.
 * Removed exercises keep their slot in the full order, so « Remettre » puts them back where they were.
 */
export function shiftOrder(
	all: readonly string[],
	removed: ReadonlySet<string>,
	id: string,
	delta: -1 | 1
): string[] | null {
	const kept = all.filter((x) => !removed.has(x));
	const i = kept.indexOf(id);
	const j = i + delta;
	if (i < 0 || j < 0 || j >= kept.length) return null;
	const order = [...all];
	const a = order.indexOf(kept[i]);
	const b = order.indexOf(kept[j]);
	[order[a], order[b]] = [order[b], order[a]];
	return order;
}
