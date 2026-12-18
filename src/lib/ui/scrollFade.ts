/*
  scrollFade (R9): Svelte action that fades the edge of a scroller when more content lies beyond it.
  Usage: <div use:scrollFade={{ axis: 'y', size: 24 }}> (axis 'y' | 'x', size in px, default 24).
  Behaviour: sets a CSS mask-image (alpha gradient) only on the sides that still have content to
  scroll to; no mask otherwise. Updates on scroll and on resize (ResizeObserver) of the node and
  its children. The mask changes no layout. Not an animation, so reduced motion changes nothing.
  Pure decision in fadeSides(); the mask string in fadeMask().
*/
export type FadeAxis = 'x' | 'y';
export interface FadeOptions {
	axis: FadeAxis;
	size?: number;
}
export interface FadeSides {
	start: boolean;
	end: boolean;
}

/** Which edges have hidden content. `eps` absorbs sub-pixel rounding. */
export function fadeSides(pos: number, viewport: number, content: number, eps = 1): FadeSides {
	const max = content - viewport;
	if (max <= eps) return { start: false, end: false };
	return { start: pos > eps, end: pos < max - eps };
}

export function fadeMask(axis: FadeAxis, sides: FadeSides, size: number): string {
	if (!sides.start && !sides.end) return '';
	const dir = axis === 'y' ? 'to bottom' : 'to right';
	const a = sides.start ? `transparent 0, black ${size}px` : 'black 0';
	const b = sides.end ? `black calc(100% - ${size}px), transparent 100%` : 'black 100%';
	return `linear-gradient(${dir}, ${a}, ${b})`;
}

export function scrollFade(node: HTMLElement, options: FadeOptions) {
	let opts = options;
	const apply = () => {
		const y = opts.axis === 'y';
		const sides = fadeSides(
			y ? node.scrollTop : node.scrollLeft,
			y ? node.clientHeight : node.clientWidth,
			y ? node.scrollHeight : node.scrollWidth
		);
		const mask = fadeMask(opts.axis, sides, opts.size ?? 24);
		node.style.maskImage = mask;
		node.style.setProperty('-webkit-mask-image', mask);
		node.dataset.fade = `${sides.start ? 's' : ''}${sides.end ? 'e' : ''}`;
	};
	node.addEventListener('scroll', apply, { passive: true });
	const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(apply);
	ro?.observe(node);
	for (const c of Array.from(node.children)) ro?.observe(c);
	apply();
	return {
		update(next: FadeOptions) {
			opts = next;
			apply();
		},
		destroy() {
			node.removeEventListener('scroll', apply);
			ro?.disconnect();
			node.style.maskImage = '';
			node.style.removeProperty('-webkit-mask-image');
			delete node.dataset.fade;
		}
	};
}
