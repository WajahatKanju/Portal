/** Display helpers for the owner views. Money stays integer minor units until the last step. */
import type { ShopData } from './portal-data';

// Minor-unit digits per ISO 4217. This is the money convention, not how a locale likes to show a
// currency: Intl reports 0 digits for PKR because rupees are rarely shown with paisa, but the POS
// stores paisa. Everything not listed has 2.
const ZERO = new Set([
	'BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'UYI', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'
]);
const THREE = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);
const FOUR = new Set(['CLF', 'UYW']);

export function currencyExponent(currency: string): number {
	const code = currency.toUpperCase();
	if (ZERO.has(code)) return 0;
	if (THREE.has(code)) return 3;
	if (FOUR.has(code)) return 4;
	return 2;
}

/** "245000" + "PKR" -> "PKR 2,450.00". BigInt does the split, so long values stay exact. */
export function formatMoney(minor: string, currency: string): string {
	if (!/^-?\d+$/.test(minor)) return `${currency} ${minor}`.trim();
	const digits = currencyExponent(currency);
	const value = BigInt(minor);
	const negative = value < 0n;
	const abs = negative ? -value : value;
	const scale = 10n ** BigInt(digits);
	const whole = (abs / scale).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
	const fraction = digits ? `.${(abs % scale).toString().padStart(digits, '0')}` : '';
	return `${negative ? '-' : ''}${currency} ${whole}${fraction}`;
}

/** Unit price times quantity, in minor units. Returns '0' for a quantity that is not a whole number. */
export function lineTotalMinor(unitMinor: string, quantity: number): string {
	if (!/^-?\d+$/.test(unitMinor) || !Number.isSafeInteger(quantity)) return '0';
	return (BigInt(unitMinor) * BigInt(quantity)).toString();
}

export const syncStatusLabel: Record<ShopData['status'], string> = {
	live: 'Live',
	'catching-up': 'Catching up',
	'last-synced': 'Last synced'
};

export const statusTone = (status: string): 'ok' | 'warn' => (status === 'settled' ? 'ok' : 'warn');
