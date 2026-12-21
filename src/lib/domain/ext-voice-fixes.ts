import type { VoiceIntent } from './voice';

/** `skip_rest` as emitted by the voice session: `start` is set by « go » (not « stop »). */
export type SkipRestIntent = Extract<VoiceIntent, { type: 'skip_rest' }> & { start?: boolean };
