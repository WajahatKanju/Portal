import { formatMoney } from '../shop/format';
import { compact } from './analytics';

/** Whole-number minor units to "PKR 1,234.50". */
export const moneyIn = (currency: string) => (minor: number) => formatMoney(String(Math.round(minor)), currency);
/** The same without paisa, for headline tiles: "PKR 1,235". */
export const moneyWhole = (currency: string) => (minor: number) => formatMoney(String(Math.round(minor / 100) * 100), currency).replace(/\.00$/, '');
export const shortMoney = (currency: string) => (minor: number) => `${currency} ${compact(minor)}`;

const dayFmt = new Intl.DateTimeFormat([], { day: 'numeric', month: 'short' });
const wdayFmt = new Intl.DateTimeFormat([], { weekday: 'long' });
export const dayLabel = (t: number) => dayFmt.format(t);
export const weekdayName = (t: number) => wdayFmt.format(t);
export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const hourName = (h: number) => (h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`);
export const hourShort = (h: number) => (h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`);
export const pct = (share: number) => `${Math.round(share * 100)}%`;
export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const timeOf = (iso: string | null) =>
	iso ? new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';
export const ago = (t: number | null, now: number) => {
	if (t === null) return 'never';
	const d = Math.max(0, now - t);
	const days = Math.floor(d / 86_400_000);
	if (days >= 1) return `${days}d ago`;
	const h = Math.floor(d / 3_600_000);
	return h >= 1 ? `${h}h ago` : `${Math.max(1, Math.floor(d / 60_000))}m ago`;
};
/** "branch" -> "branches", "category" -> "categories", "order" -> "orders". */
export const pluralOf = (word: string) =>
	/(s|x|z|ch|sh)$/.test(word) ? `${word}es` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
/** "1 order" / "3 orders". */
export const plural = (n: number, one: string, many = pluralOf(one)) => `${num(n)} ${n === 1 ? one : many}`;
