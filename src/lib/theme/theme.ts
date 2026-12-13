/** A theme is one named set of design tokens. Its colours and fonts live in CSS. */
export type Scheme = 'light' | 'dark';

export interface Theme {
	readonly id: string;
	readonly label: string;
	readonly scheme: Scheme;
	/** Colour of the browser's own toolbar. */
	readonly chrome: string;
}

/** To add a theme: one entry here and one `[data-theme='<id>']` block in themes.css. */
export const themes: readonly Theme[] = [
	{ id: 'dark', label: 'Gold dark', scheme: 'dark', chrome: '#0d0c0a' },
	{ id: 'light', label: 'Gold light', scheme: 'light', chrome: '#faf7f0' },
	{ id: 'noir', label: 'Noir', scheme: 'dark', chrome: '#0a0a0a' },
	{ id: 'editorial', label: 'Editorial', scheme: 'light', chrome: '#f4efe6' }
];

export const defaultTheme = themes[0];

export const themeById = (id: string | null | undefined): Theme =>
	themes.find((theme) => theme.id === id) ?? defaultTheme;
