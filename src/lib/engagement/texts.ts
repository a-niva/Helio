/* Texts of S21 (spec/01-ecrans § S21, mockups/13-reprise.html). Non-breaking spaces as escapes. */

export const REPRISE = {
	title: 'Content de te revoir.',
	body: 'On reprend à environ 90 % pour que tes articulations suivent. Deux séances et tu retrouves tes charges.',
	listLabel: 'Séance de reprise · ~{min} min',
	go: 'On y va',
	back: "Reprendre là où j'en étais"
} as const;

export function allEngagementTexts(): { id: string; text: string }[] {
	return Object.entries(REPRISE).map(([k, text]) => ({ id: `S21.${k}`, text }));
}
