/** Pure phone helpers. Safe to import from the browser too. */

/**
 * Normalises to E.164. Pakistan is the default country, and PK numbers must be
 * mobiles (+92 3xx xxxxxxx). Other countries are accepted if they are 8–15 digits.
 */
export function normalizePhone(input: string): string | null {
	const raw = input.trim().replace(/[\s\-().]/g, '');
	if (!raw) return null;

	let digits: string;
	if (raw.startsWith('+')) digits = raw.slice(1);
	else if (raw.startsWith('00')) digits = raw.slice(2);
	else if (raw.startsWith('0')) digits = `92${raw.slice(1)}`;
	else if (/^3\d{9}$/.test(raw)) digits = `92${raw}`;
	else digits = raw;

	if (!/^\d{8,15}$/.test(digits)) return null;
	if (digits.startsWith('92') && !/^923\d{9}$/.test(digits)) return null;
	return `+${digits}`;
}

/** "+92 300 ••• 4567": enough for the owner to recognise it, not enough to leak it. */
export function maskPhone(phone: string): string {
	const pk = /^\+92(3\d{2})(\d{3})(\d{4})$/.exec(phone);
	if (pk) return `+92 ${pk[1]} ••• ${pk[3]}`;
	return `${phone.slice(0, 3)} ••• ${phone.slice(-4)}`;
}
