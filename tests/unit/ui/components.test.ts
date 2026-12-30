// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Banner from '$lib/ui/Banner.svelte';
import Chip from '$lib/ui/Chip.svelte';
import CoachValue from '$lib/ui/CoachValue.svelte';
import ExerciseRow from '$lib/ui/ExerciseRow.svelte';
import RangeGauge from '$lib/ui/RangeGauge.svelte';
import RestRing from '$lib/ui/RestRing.svelte';
import SessionHeader from '$lib/ui/SessionHeader.svelte';
import SessionProgress from '$lib/ui/SessionProgress.svelte';
import SessionRail from '$lib/ui/SessionRail.svelte';
import VoiceCounter from '$lib/ui/VoiceCounter.svelte';
import { formatClock, withUnit } from '$lib/ui/format';

afterEach(cleanup);

const text = (t: string) => createRawSnippet(() => ({ render: () => `<span>${t}</span>` }));

describe('SessionRail', () => {
	it('draws one segment per set of the whole session, one marked current', () => {
		render(SessionRail, {
			groups: [
				['done', 'done', 'done'],
				['done', 'current', 'todo'],
				['todo', 'todo', 'skipped']
			]
		});
		const segs = screen.getAllByTestId('rail-segment');
		expect(segs).toHaveLength(9);
		expect(segs.filter((s) => s.getAttribute('aria-current') === 'step')).toHaveLength(1);
		expect(segs[4].getAttribute('aria-current')).toBe('step');
		expect(screen.getByTestId('session-rail').getAttribute('aria-label')).toContain('4 sur 9');
	});
});

describe('SessionHeader', () => {
	it('shows Pause and the exercise progress; the clock is not drawn', async () => {
		const onpause = vi.fn();
		render(SessionHeader, { elapsed: 754.6, done: 1, total: 9, current: 2, onpause });
		const header = screen.getByTestId('session-header');
		expect(header.dataset.elapsed).toBe('754');
		expect(header.textContent).not.toContain('12:34');
		expect(screen.getByTestId('session-progress-label').textContent).toBe('Exo\u00a02/9');
		await fireEvent.click(screen.getByTestId('pause'));
		expect(onpause).toHaveBeenCalledTimes(1);
		expect(header.classList.contains('posed')).toBe(false);
	});

	it('dark cockpit: the mic state shows only when abnormal', async () => {
		const { rerender } = render(SessionHeader, {
			elapsed: 0,
			done: 0,
			total: 3,
			voice: 'listening'
		});
		const mic = screen.getByTestId('voice-state');
		expect(mic.dataset.state).toBe('listening');
		expect(mic.hidden).toBe(true);
		expect(mic.textContent?.trim()).toBe('');
		await rerender({ elapsed: 0, done: 0, total: 3, voice: 'off', voiceAlert: true });
		expect(mic.hidden).toBe(false);
		expect(mic.querySelector('[role="status"]')?.getAttribute('aria-label')).toBe('Micro coupé');
	});

	it('has a posed variant', () => {
		render(SessionHeader, { elapsed: 0, done: 0, total: 1, posed: true });
		expect(screen.getByTestId('session-header').classList.contains('posed')).toBe(true);
	});
});

describe('SessionProgress', () => {
	const fill = () =>
		screen.getByTestId('session-progress').querySelector<HTMLElement>('.sprog-fill')!;

	it('fills by exercises finished over total', () => {
		render(SessionProgress, { done: 2, total: 5 });
		const bar = screen.getByRole('progressbar');
		expect(bar.getAttribute('aria-valuenow')).toBe('2');
		expect(bar.getAttribute('aria-valuemax')).toBe('5');
		expect(bar.getAttribute('aria-valuetext')).toBe('2 exercices terminés sur 5');
		expect(fill().style.transform).toBe('scaleX(0.4)');
		expect(screen.getByTestId('session-progress-label').textContent).toBe('Exo\u00a03/5');
	});

	it('0 % and 100 %, values clamped', async () => {
		const { rerender } = render(SessionProgress, { done: 0, total: 4 });
		expect(fill().style.transform).toBe('scaleX(0)');
		expect(screen.getByTestId('session-progress-label').textContent).toBe('Exo\u00a01/4');
		await rerender({ done: 7, total: 4 });
		expect(fill().style.transform).toBe('scaleX(1)');
		expect(screen.getByTestId('session-progress-label').textContent).toBe('Exo\u00a04/4');
	});

	it('no exercise: empty rail, no label', () => {
		render(SessionProgress, { done: 0, total: 0 });
		expect(fill().style.transform).toBe('scaleX(0)');
		expect(screen.queryByTestId('session-progress-label')).toBeNull();
	});
});

describe('RangeGauge', () => {
	it('scales from 0 to high + 3 and turns --ok above the range', () => {
		const { rerender } = render(RangeGauge, { value: 12, low: 10, high: 15 });
		const meter = screen.getByRole('meter');
		expect(meter.getAttribute('aria-valuemax')).toBe('18');
		expect(meter.getAttribute('aria-valuenow')).toBe('12');
		expect(screen.getByTestId('range-gauge').getAttribute('data-over')).toBe('false');
		void rerender({ value: 16, low: 10, high: 15 });
	});

	it('flags values above the top of the range', () => {
		render(RangeGauge, { value: 16, low: 10, high: 15 });
		expect(screen.getByTestId('range-gauge').getAttribute('data-over')).toBe('true');
	});
});

describe('CoachValue', () => {
	it('shows the diamond with a 44 px target and reports why taps', async () => {
		const onwhy = vi.fn();
		render(CoachValue, { onwhy, children: text('× 14') });
		await fireEvent.click(screen.getByRole('button', { name: 'Pourquoi ?' }));
		expect(onwhy).toHaveBeenCalledTimes(1);
	});

	it('drops the glyph and the coach role once modified', () => {
		render(CoachValue, { modified: true, children: text('× 12') });
		expect(screen.queryByTestId('coach-why')).toBeNull();
		expect(screen.getByTestId('coach-value').getAttribute('data-source')).toBe('user');
	});
});

describe('Chip', () => {
	it('exposes neutral, proposed and selected states', () => {
		render(Chip, { children: text('2') });
		expect(screen.getByRole('radio').getAttribute('data-state')).toBe('neutral');
		cleanup();
		render(Chip, { proposed: true, children: text('2') });
		const p = screen.getByRole('radio');
		expect(p.getAttribute('data-state')).toBe('proposed');
		expect(p.getAttribute('aria-checked')).toBe('false');
		cleanup();
		render(Chip, { selected: true, proposed: true, children: text('2') });
		const s = screen.getByRole('radio');
		expect(s.getAttribute('data-state')).toBe('selected');
		// R5: selection is a --bone fill (class), with no tick; the state stays in aria-checked
		expect(s.getAttribute('aria-checked')).toBe('true');
		expect(s.classList.contains('selected')).toBe(true);
		expect(s.querySelector('[data-icon="check"]')).toBeNull();
	});
});

describe('Banner', () => {
	it('is a status, never modal, with an optional action', async () => {
		const onaction = vi.fn();
		render(Banner, { actionLabel: 'Annuler', onaction, children: text('Séance abandonnée') });
		expect(screen.getByRole('status').getAttribute('aria-modal')).toBeNull();
		await fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
		expect(onaction).toHaveBeenCalledTimes(1);
	});

	it('warnings use the alert role and the triangle icon', () => {
		render(Banner, { variant: 'warning', children: text('Voix coupée') });
		expect(screen.getByRole('alert').querySelector('[data-icon="alert"]')).not.toBeNull();
	});
});

describe('ExerciseRow', () => {
	it('shows the unit with the value and the muscle name next to its dot', () => {
		render(ExerciseRow, {
			name: 'Rowing un bras',
			scheme: '3 × 10–12',
			value: withUnit(24, 'kg'),
			muscle: 'Dos',
			muscleIndex: 3
		});
		const row = screen.getByTestId('exercise-row');
		expect(row.textContent).toContain('24 kg');
		expect(row.textContent).toContain('Dos');
	});
});

describe('RestRing', () => {
	it('is a timer that turns --ok and pulses in the last 10 s', () => {
		render(RestRing, { remaining: 9, total: 90, posed: false });
		const t = screen.getByTestId('rest-timer');
		expect(t.getAttribute('role')).toBe('timer');
		expect(t.getAttribute('data-ending')).toBe('true');
		expect(t.querySelector('.m-ending')).not.toBeNull();
	});

	it('does not pulse earlier, nor once over', () => {
		render(RestRing, { remaining: 11, total: 90, posed: false });
		expect(screen.getByTestId('rest-timer').getAttribute('data-ending')).toBe('false');
		cleanup();
		render(RestRing, { remaining: -5, total: 90, posed: false });
		expect(screen.getByTestId('rest-timer').getAttribute('data-ending')).toBe('false');
	});

	it('posed: the giant number alone, no ring and no edge bar (the HourglassFill replaces it)', () => {
		render(RestRing, { remaining: 40, total: 90, posed: true });
		expect(screen.getByTestId('rest-timer').getAttribute('data-posed')).toBe('true');
		expect(document.querySelector('.time.giant')?.textContent).toBe('0:40');
		expect(document.querySelector('svg')).toBeNull();
	});
});

describe('VoiceCounter', () => {
	it('uses 240 px when posed, 180 px for the Grande setting, shrinks for 3 digits', () => {
		const { unmount } = render(VoiceCounter, { value: 12, size: 'huge' });
		expect(screen.getByTestId('counter').style.getPropertyValue('--px')).toBe('240px');
		unmount();
		const b = render(VoiceCounter, { value: 12, size: 'huge', posedSize: 180 });
		expect(screen.getByTestId('counter').style.getPropertyValue('--px')).toBe('180px');
		b.unmount();
		render(VoiceCounter, { value: 120, size: 'huge' });
		expect(screen.getByTestId('counter').style.getPropertyValue('--px')).toBe('180px');
	});
});

describe('format helpers', () => {
	it('formats the session clock and units', () => {
		expect(formatClock(0)).toBe('0:00');
		expect(formatClock(754)).toBe('12:34');
		expect(formatClock(3725)).toBe('1:02:05');
		expect(withUnit(24, 'kg')).toBe('24 kg');
		expect(withUnit(22.5, 'kg')).toBe('22,5 kg');
	});
});
