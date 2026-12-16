import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHaptics, pulseCurrent, pulseWith } from '../../../src/lib/device/haptics';

afterEach(() => vi.unstubAllGlobals());

describe('shared haptics helpers', () => {
	it('pulseWith honours the Vibrations setting', () => {
		const vibrate = vi.fn();
		vi.stubGlobal('navigator', { vibrate });
		pulseWith(false, 'slider');
		expect(vibrate).not.toHaveBeenCalled();
		pulseWith(true, 'slider');
		expect(vibrate).toHaveBeenCalledExactlyOnceWith(8);
	});

	it('pulseCurrent follows the latest session haptics and its enabled flag', () => {
		const vibrate = vi.fn();
		vi.stubGlobal('navigator', { vibrate });
		const h = createHaptics({ enabled: false });
		pulseCurrent('hold_end');
		expect(vibrate).not.toHaveBeenCalled();
		h.enabled = true;
		pulseCurrent('hold_end');
		expect(vibrate).toHaveBeenCalledExactlyOnceWith(20);
	});

	it('a standalone pulse does not replace the session haptics', () => {
		const vibrate = vi.fn();
		vi.stubGlobal('navigator', { vibrate });
		createHaptics({ enabled: true });
		pulseWith(false, 'slider');
		pulseCurrent('refused');
		expect(vibrate).toHaveBeenCalledExactlyOnceWith([30, 40, 30]);
	});
});
