/**
 * Live phone formatting + country detection for the login field.
 * Pure and browser-safe. Display only: normalizePhone() in ./phone stays the
 * single source of truth for what is a valid, storable number.
 */

export interface Country {
	iso: string;
	name: string;
	/** Dial code without the plus, e.g. "92". */
	dial: string;
	/** Digit grouping of the national number, e.g. [3, 7] -> "345 1234567". */
	groups?: number[];
}

/** Longest dial codes are matched first, so order here does not matter. */
export const COUNTRIES: readonly Country[] = [
	{ iso: 'PK', name: 'Pakistan', dial: '92', groups: [3, 7] },
	{ iso: 'IN', name: 'India', dial: '91', groups: [5, 5] },
	{ iso: 'BD', name: 'Bangladesh', dial: '880', groups: [4, 6] },
	{ iso: 'AF', name: 'Afghanistan', dial: '93', groups: [2, 3, 4] },
	{ iso: 'LK', name: 'Sri Lanka', dial: '94', groups: [2, 3, 4] },
	{ iso: 'NP', name: 'Nepal', dial: '977', groups: [3, 3, 4] },
	{ iso: 'AE', name: 'United Arab Emirates', dial: '971', groups: [2, 3, 4] },
	{ iso: 'SA', name: 'Saudi Arabia', dial: '966', groups: [2, 3, 4] },
	{ iso: 'QA', name: 'Qatar', dial: '974', groups: [4, 4] },
	{ iso: 'KW', name: 'Kuwait', dial: '965', groups: [4, 4] },
	{ iso: 'OM', name: 'Oman', dial: '968', groups: [4, 4] },
	{ iso: 'BH', name: 'Bahrain', dial: '973', groups: [4, 4] },
	{ iso: 'TR', name: 'Türkiye', dial: '90', groups: [3, 3, 4] },
	{ iso: 'IR', name: 'Iran', dial: '98', groups: [3, 3, 4] },
	{ iso: 'GB', name: 'United Kingdom', dial: '44', groups: [4, 6] },
	{ iso: 'US', name: 'United States / Canada', dial: '1', groups: [3, 3, 4] },
	{ iso: 'DE', name: 'Germany', dial: '49' },
	{ iso: 'FR', name: 'France', dial: '33', groups: [1, 2, 2, 2, 2] },
	{ iso: 'IT', name: 'Italy', dial: '39', groups: [3, 3, 4] },
	{ iso: 'ES', name: 'Spain', dial: '34', groups: [3, 3, 3] },
	{ iso: 'NL', name: 'Netherlands', dial: '31' },
	{ iso: 'RU', name: 'Russia', dial: '7', groups: [3, 3, 4] },
	{ iso: 'CN', name: 'China', dial: '86', groups: [3, 4, 4] },
	{ iso: 'JP', name: 'Japan', dial: '81' },
	{ iso: 'KR', name: 'South Korea', dial: '82' },
	{ iso: 'SG', name: 'Singapore', dial: '65', groups: [4, 4] },
	{ iso: 'MY', name: 'Malaysia', dial: '60' },
	{ iso: 'ID', name: 'Indonesia', dial: '62' },
	{ iso: 'AU', name: 'Australia', dial: '61', groups: [3, 3, 3] },
	{ iso: 'EG', name: 'Egypt', dial: '20', groups: [3, 3, 4] },
	{ iso: 'NG', name: 'Nigeria', dial: '234', groups: [3, 3, 4] },
	{ iso: 'ZA', name: 'South Africa', dial: '27', groups: [2, 3, 4] },
	{ iso: 'KE', name: 'Kenya', dial: '254', groups: [3, 3, 3] },
	{ iso: 'BR', name: 'Brazil', dial: '55', groups: [2, 5, 4] },
	{ iso: 'MX', name: 'Mexico', dial: '52', groups: [3, 3, 4] }
];

export const DEFAULT_COUNTRY: Country = COUNTRIES[0];

const MAX_DIGITS = 15; // E.164
const PK = DEFAULT_COUNTRY;
const PK_NATIONAL = 10; // 3xx xxxxxxx

const byDial = new Map(COUNTRIES.map((c) => [c.dial, c]));

/** Regional-indicator flag, e.g. "PK" -> 🇵🇰. */
export function flagOf(iso: string): string {
	return String.fromCodePoint(...[...iso.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

/** How the typed text is being read. */
type Parsed =
	| { kind: 'empty' }
	| { kind: 'plus'; digits: string } // +… or 00…  (international)
	| { kind: 'pk-local'; digits: string } // 0300…   (leading zero)
	| { kind: 'pk-bare'; digits: string } // 300…    (bare mobile)
	| { kind: 'other'; digits: string }; // anything else, left alone

function parse(input: string): Parsed {
	const cleaned = input.replace(/[^\d+]/g, '');
	const hasPlus = cleaned.startsWith('+');
	const digits = cleaned.replace(/\+/g, '');

	if (hasPlus) return { kind: 'plus', digits };
	if (!digits) return { kind: 'empty' };
	if (digits.startsWith('00')) return { kind: 'plus', digits: digits.slice(2) };
	if (digits.startsWith('0')) return { kind: 'pk-local', digits };
	if (digits.startsWith('3')) return { kind: 'pk-bare', digits };
	// A pasted "923001234567" is plainly international; treat it so.
	if (digits.startsWith('92') && digits.length >= 12) return { kind: 'plus', digits };
	return { kind: 'other', digits };
}

/** Matches the longest known dial code at the start of `digits`. */
function matchDial(digits: string): Country | null {
	for (const len of [3, 2, 1]) {
		const hit = byDial.get(digits.slice(0, len));
		if (hit && digits.length >= len) return hit;
	}
	return null;
}

/** The country the typed number belongs to, or null when it is not (yet) clear. */
export function detectCountry(input: string): Country | null {
	const p = parse(input);
	switch (p.kind) {
		case 'empty':
			return null;
		case 'pk-local':
		case 'pk-bare':
			return PK;
		case 'plus':
			return matchDial(p.digits);
		case 'other':
			return null;
	}
}

function group(digits: string, sizes: readonly number[]): string {
	const parts: string[] = [];
	let at = 0;
	for (const size of sizes) {
		if (at >= digits.length) break;
		parts.push(digits.slice(at, at + size));
		at += size;
	}
	// Anything past the known groups stays together rather than being dropped.
	if (at < digits.length) parts.push(digits.slice(at));
	return parts.join(' ');
}

const GENERIC_GROUPS = [3, 3, 3, 3, 3];

/**
 * Formats what the owner is typing:
 *   0300 1234567        (Pakistan, leading zero)
 *   300 1234567         (Pakistan, bare mobile)
 *   +92 300 1234567     (Pakistan, international)
 *   +44 7911 123456     (other countries use their own grouping)
 * Non-digits are stripped, the length is capped, and the result never has a
 * trailing separator, so deleting a space just works.
 */
export function formatPhoneInput(input: string): string {
	const p = parse(input);

	switch (p.kind) {
		case 'empty':
			return '';
		case 'other':
			return p.digits.slice(0, MAX_DIGITS);
		case 'pk-local':
			return group(p.digits.slice(0, PK_NATIONAL + 1), [4, 7]);
		case 'pk-bare':
			return group(p.digits.slice(0, PK_NATIONAL), PK.groups ?? GENERIC_GROUPS);
		case 'plus': {
			const digits = p.digits.slice(0, MAX_DIGITS);
			if (!digits) return '+';
			const country = matchDial(digits);
			if (!country) return `+${digits}`;
			const cap = country === PK ? PK_NATIONAL : MAX_DIGITS - country.dial.length;
			const national = digits.slice(country.dial.length, country.dial.length + cap);
			const body = group(national, country.groups ?? GENERIC_GROUPS);
			return body ? `+${country.dial} ${body}` : `+${country.dial}`;
		}
	}
}

export function countDigits(text: string): number {
	return text.replace(/\D/g, '').length;
}

/** Caret index in `formatted` that sits right after its `digitCount`-th digit. */
export function caretForDigits(formatted: string, digitCount: number): number {
	if (digitCount <= 0) return formatted.startsWith('+') ? 1 : 0;
	let seen = 0;
	for (let i = 0; i < formatted.length; i++) {
		if (/\d/.test(formatted[i])) {
			seen += 1;
			if (seen === digitCount) return i + 1;
		}
	}
	return formatted.length;
}

/* ── country picker helpers (phaseA step3 part3) ── */

/** Pakistan first (the default), then everything else A–Z. */
export const COUNTRY_OPTIONS: readonly Country[] = [
	DEFAULT_COUNTRY,
	...COUNTRIES.filter((c) => c !== DEFAULT_COUNTRY).sort((a, b) => a.name.localeCompare(b.name))
];

/** The digits after the country part: what the owner would keep when changing country. */
export function nationalDigits(input: string): string {
	const p = parse(input);
	switch (p.kind) {
		case 'empty':
			return '';
		case 'pk-local':
			return p.digits.slice(1);
		case 'pk-bare':
		case 'other':
			return p.digits;
		case 'plus': {
			const country = matchDial(p.digits);
			return country ? p.digits.slice(country.dial.length) : '';
		}
	}
}

/** Re-prefixes the number with another country's code, keeping the digits already typed. */
export function switchCountry(input: string, iso: string): string {
	const country = COUNTRIES.find((c) => c.iso === iso);
	if (!country) return input;
	return formatPhoneInput(`+${country.dial}${nationalDigits(input)}`);
}
