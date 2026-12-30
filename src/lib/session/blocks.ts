/** An exercise picked outside a plan: sets follow one another with no total. */
export const isOpenBlock = (blockId: string): boolean => /(^|~)x\d+o(\+\d+)?$/.test(blockId);

/** A block and the sets added to it share their base id. */
export const baseId = (blockId: string): string => blockId.split('+')[0];
