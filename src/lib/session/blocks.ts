/** An exercise picked outside a plan: sets follow one another with no total. */
export const isOpenBlock = (blockId: string): boolean => /(^|~)x\d+o(\+\d+)?$/.test(blockId);

/** A block and the sets added to it share their base id. */
export const baseId = (blockId: string): string => blockId.split('+')[0];

/** Added by hand (free session, « + Exercice »): its load and reps were never shown before. */
export const isHandPicked = (blockId: string): boolean => /(^|~)x\d+/.test(blockId);
