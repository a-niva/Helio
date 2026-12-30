import { describe, expect, it } from 'vitest';
import type { Equipment } from '$lib/domain';
import {
	PLATE_SIZES,
	addPlate,
	decompose,
	layoutPlates,
	loadingContext,
	perSideStock,
	plateToken,
	remaining,
	removePlate,
	totalFromSide,
	withBarKg
} from '$lib/loading-bar/loading';
import { contrastRatio, resolveToken, themesFromCss } from '$lib/ui/contrast';

const plates = [
	{ kg: 20, count: 4 },
	{ kg: 10, count: 3 },
	{ kg: 2.5, count: 2 },
	{ kg: 1.25, count: 1 }
];
const barbell: Equipment = { items: [{ kind: 'barbell', barKg: 20, plates }, { kind: 'mat' }] };
const dumbbells: Equipment = {
	items: [
		{
			kind: 'dumbbell_adjustable',
			minKg: 2,
			maxKg: 20,
			stepKg: 0,
			count: 2,
			plates: [
				{ kg: 2.5, count: 8 },
				{ kg: 1.25, count: 4 }
			]
		}
	]
};

describe('side loading', () => {
	it('total is the bare bar plus twice one side', () => {
		expect(totalFromSide(20, [])).toBe(20);
		expect(totalFromSide(20, [20])).toBe(60);
		expect(totalFromSide(7, [2.5, 1.25])).toBe(14.5);
	});

	it('splits the owned plates between both sides', () => {
		expect(perSideStock(plates)).toEqual([
			{ kg: 20, count: 2 },
			{ kg: 10, count: 1 },
			{ kg: 2.5, count: 1 },
			{ kg: 1.25, count: 0 }
		]);
	});

	it('adds heaviest first and stops at the stock', () => {
		const stock = perSideStock(plates);
		let side = addPlate([], 2.5, stock);
		side = addPlate(side, 20, stock);
		expect(side).toEqual([20, 2.5]);
		expect(remaining(stock, side, 20)).toBe(1);
		expect(addPlate(side, 2.5, stock)).toEqual(side);
		expect(addPlate(side, 1.25, stock)).toEqual(side);
		expect(addPlate(side, 5, stock)).toEqual(side);
		expect(removePlate(side, 0)).toEqual([2.5]);
	});
});

describe('decompose', () => {
	const stock = perSideStock(plates);

	it('uses the fewest plates', () => {
		expect(decompose(60, 20, stock)).toEqual({ side: [20], totalKg: 60, exact: true });
		expect(decompose(85, 20, stock)).toEqual({ side: [20, 10, 2.5], totalKg: 85, exact: true });
		expect(decompose(20, 20, stock)).toEqual({ side: [], totalKg: 20, exact: true });
	});

	it('falls back to the closest load below', () => {
		expect(decompose(62, 20, stock)).toEqual({ side: [20], totalKg: 60, exact: false });
		expect(decompose(500, 20, stock)).toEqual({
			side: [20, 20, 10, 2.5],
			totalKg: 125,
			exact: false
		});
		expect(decompose(10, 20, stock)).toEqual({ side: [], totalKg: 20, exact: false });
	});

	it('is not fooled by a greedy choice', () => {
		const s = [
			{ kg: 15, count: 1 },
			{ kg: 10, count: 2 }
		];
		expect(decompose(40, 0, s).side).toEqual([10, 10]);
	});
});

describe('loading context', () => {
	it('reads the bar and its plates', () => {
		expect(loadingContext(barbell, 'barbell')).toEqual({
			baseKg: 20,
			stock: perSideStock(plates),
			name: 'Barre'
		});
	});

	it('shares dumbbell plates between both handles unless a single one is loaded', () => {
		expect(loadingContext(dumbbells, 'dumbbell')).toEqual({
			baseKg: 2,
			stock: [
				{ kg: 2.5, count: 2 },
				{ kg: 1.25, count: 1 }
			],
			name: 'Poignée'
		});
		expect(loadingContext(dumbbells, 'dumbbell', false)?.stock[0].count).toBe(4);
	});

	it('is null without the matching equipment', () => {
		expect(loadingContext(dumbbells, 'barbell')).toBeNull();
		expect(loadingContext(barbell, 'dumbbell')).toBeNull();
	});
});

describe('withBarKg', () => {
	it('changes only the bar weight', () => {
		const out = withBarKg(barbell, 7.5);
		expect(out.items).toEqual([{ kind: 'barbell', barKg: 7.5, plates }, { kind: 'mat' }]);
		expect(barbell.items[0]).toMatchObject({ barKg: 20 });
	});

	it('leaves equipment without a bar untouched', () => {
		expect(withBarKg(dumbbells, 10)).toEqual(dumbbells);
	});
});

describe('drawing', () => {
	it('makes heavier plates taller and thicker', () => {
		const out = layoutPlates([...PLATE_SIZES], 1000);
		for (let i = 1; i < out.length; i++) {
			expect(out[i].height).toBeLessThan(out[i - 1].height);
			expect(out[i].width).toBeLessThanOrEqual(out[i - 1].width);
			expect(out[i].x).toBeGreaterThanOrEqual(out[i - 1].x + out[i - 1].width);
		}
	});

	it('squeezes a long stack into the sleeve', () => {
		const out = layoutPlates(Array(14).fill(20), 240);
		const last = out[out.length - 1];
		expect(last.x + last.width).toBeLessThanOrEqual(240 + 1e-6);
	});

	it('gives every listed size its own colour token, readable', async () => {
		const nodeFs = 'node:fs';
		const { readFileSync } = (await import(/* @vite-ignore */ nodeFs as string)) as {
			readFileSync(path: string, encoding: string): string;
		};
		const themes = themesFromCss(readFileSync('src/lib/ui/tokens.css', 'utf8'));
		const tokens = PLATE_SIZES.map(plateToken);
		expect(new Set(tokens).size).toBe(PLATE_SIZES.length);
		for (const vars of Object.values(themes)) {
			for (const t of [...tokens, plateToken(0.5)]) {
				const bg = resolveToken(vars, vars[t.slice(2)]);
				const fg = resolveToken(vars, vars[`${t.slice(2)}-ink`]);
				expect(contrastRatio(fg, bg), t).toBeGreaterThanOrEqual(4.5);
			}
		}
	});
});
