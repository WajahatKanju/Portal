import { themeById, type Theme } from './theme';

const THEME_KEY = 'portal.theme';
/** Stored too, so app.html can paint the right scheme before the app loads. */
const SCHEME_KEY = 'portal.scheme';

export function loadTheme(): Theme {
	try {
		return themeById(localStorage.getItem(THEME_KEY));
	} catch {
		return themeById(null);
	}
}

export function saveTheme(theme: Theme): void {
	try {
		localStorage.setItem(THEME_KEY, theme.id);
		localStorage.setItem(SCHEME_KEY, theme.scheme);
	} catch {
		// Storage blocked: the choice lasts for this visit only.
	}
}

export function showTheme(theme: Theme): void {
	document.documentElement.dataset.theme = theme.id;
	document.documentElement.dataset.scheme = theme.scheme;
	document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.chrome);
}
