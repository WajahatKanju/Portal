/**
 * The "many counters, many branches" simulation, as plain data and functions.
 * No Svelte in here, so it can be tested on its own.
 */
export type XY = [number, number];
export type Seg = { from: string; to: string; t0: number; t1: number };
export type Sale = { id: number; t: number; at: string; amt: number; last?: boolean };

export const CYCLE = 22;
/** Branch A has no internet from 4s to 13s. */
export const DOWN = [4, 13] as const;
const LAN = 0.45, WAN = 0.9, PH = 0.6;

export const holders = ['a1', 'a2', 'a3', 'b1', 'b2', 'cloud', 'phone'];
export const sales: Sale[] = [
	{ id: 0, t: 1.0, at: 'b1', amt: 640 },
	{ id: 1, t: 2.4, at: 'a2', amt: 850 },
	{ id: 2, t: 5.0, at: 'a1', amt: 1200 },
	{ id: 3, t: 6.4, at: 'a3', amt: 320 },
	{ id: 4, t: 7.6, at: 'b2', amt: 450 },
	{ id: 5, t: 9.0, at: 'a2', amt: 780 },
	{ id: 6, t: 10.6, at: 'b1', amt: 275 },
	{ id: 7, t: 11.2, at: 'a1', amt: 420, last: true }, // the last bottle, sold twice
	{ id: 8, t: 11.3, at: 'a3', amt: 420, last: true }
];

export const brOf = (id: string) => (id[0] === 'b' ? 'B' : 'A');
const kidsOf = (br: string) => holders.filter((h) => h.length === 2 && h[0] === br.toLowerCase());
/** If the branch's internet is down when a message wants to leave, it waits and leaves when the internet is back. */
const hold = (br: string, t: number, n: number) => (br === 'A' && t >= DOWN[0] && t < DOWN[1] ? DOWN[1] + n * 0.18 : t);

export const routes: Seg[][] = sales.map((s) => {
	const X = brOf(s.at), Y = X === 'A' ? 'B' : 'A';
	const hx = 'hub' + X, hy = 'hub' + Y;
	const g: Seg[] = [];
	const h1 = s.t + LAN;
	g.push({ from: s.at, to: hx, t0: s.t, t1: h1 });
	kidsOf(X).filter((k) => k !== s.at).forEach((k) => g.push({ from: hx, to: k, t0: h1, t1: h1 + LAN }));
	const u0 = hold(X, h1, s.id);
	g.push({ from: hx, to: 'cloud', t0: u0, t1: u0 + WAN });
	g.push({ from: 'cloud', to: 'phone', t0: u0 + WAN, t1: u0 + WAN + PH });
	const d0 = hold(Y, u0 + WAN, s.id);
	g.push({ from: 'cloud', to: hy, t0: d0, t1: d0 + WAN });
	kidsOf(Y).forEach((k) => g.push({ from: hy, to: k, t0: d0 + WAN, t1: d0 + WAN + LAN }));
	return g;
});

/** When does each place learn about each sale? */
export const knowAt: Record<string, number>[] = routes.map((g, i) => {
	const m: Record<string, number> = { [sales[i].at]: sales[i].t };
	g.forEach((x) => { if (holders.includes(x.to)) m[x.to] = x.t1; });
	return m;
});

/** Share of (sale, place) pairs that are up to date at time t, as a whole percent. */
export const agree = (t: number) => {
	const occ = sales.filter((s) => s.t <= t);
	if (!occ.length) return 100;
	let n = 0;
	occ.forEach((s) => holders.forEach((h) => { if (knowAt[s.id][h] <= t) n++; }));
	return Math.round((100 * n) / (occ.length * holders.length));
};
export const series = Array.from({ length: Math.round(CYCLE / 0.25) + 1 }, (_, k) => ({ t: k * 0.25, v: agree(k * 0.25) }));
export const flagAt = Math.max(knowAt[7].a3, knowAt[8].a1);

export const caps: [number, string][] = [
	[0, 'Every counter is online. A sale shows up everywhere within a second.'],
	[4, 'Branch A loses the internet. Its counters keep selling and keep talking to each other.'],
	[11.2, 'Two counters sell the last bottle at the same moment.'],
	[flagAt, 'Both sales are kept. The shortage is flagged for the owner.'],
	[13, 'The internet is back. Branch A sends everything it saved.'],
	[16.8, 'Every counter, branch and phone agrees again. Nothing was lost.']
];

export const POS: { land: Record<string, XY>; port: Record<string, XY> } = {
	land: { a1: [70, 170], a2: [70, 300], a3: [70, 430], hubA: [230, 300], b1: [930, 220], b2: [930, 380], hubB: [770, 300], cloud: [500, 95], phone: [500, 265] },
	port: { a1: [35, 390], a2: [100, 390], a3: [165, 390], hubA: [100, 270], b1: [255, 390], b2: [345, 390], hubB: [300, 270], cloud: [200, 60], phone: [200, 170] }
};
export const NODE_ICON: Record<string, string> = { a1: 'screen', a2: 'screen', a3: 'screen', b1: 'screen', b2: 'screen', cloud: 'globe', phone: 'phone' };
export const lans: [string, string][] = [['a1', 'hubA'], ['a2', 'hubA'], ['a3', 'hubA'], ['b1', 'hubB'], ['b2', 'hubB']];

const colour = (i: number) => (brOf(sales[i].at) === 'B' ? 'var(--text)' : 'var(--primary)');

/** Everything drawn at time t: packets in flight, packets waiting, sale bursts and each node's state. */
export function frameAt(t: number, pos: Record<string, XY>) {
	const pk: { k: string; x: number; y: number; c: string }[] = [];
	const stack: Record<string, number> = {};
	routes.forEach((g, i) => {
		if (sales[i].t > t) return;
		g.forEach((sg, j) => {
			const a = pos[sg.from], b = pos[sg.to];
			if (t >= sg.t0 && t < sg.t1) {
				const f = (t - sg.t0) / (sg.t1 - sg.t0);
				pk.push({ k: `${i}-${j}`, x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, c: colour(i) });
				return;
			}
			// waiting at a gateway because the link is down: stacked up beside it
			const arrived = g.find((x) => x.to === sg.from);
			if (arrived && t >= arrived.t1 && t < sg.t0 - 0.001) {
				const n = (stack[sg.from] = (stack[sg.from] ?? 0) + 1) - 1;
				pk.push({ k: `${i}-${j}`, x: a[0] - 14 + (n % 5) * 7, y: a[1] - 34 - Math.floor(n / 5) * 7, c: colour(i) });
			}
		});
	});
	const bursts = sales.filter((s) => t >= s.t && t < s.t + 1.6).map((s) => ({ id: s.id, x: pos[s.at][0], y: pos[s.at][1], q: (t - s.t) / 1.6, amt: s.amt }));
	const occ = sales.filter((s) => s.t <= t);
	const nodes = holders.map((h) => ({
		id: h, x: pos[h][0], y: pos[h][1],
		fresh: occ.every((s) => knowAt[s.id][h] <= t),
		dots: occ.map((s) => ({ i: s.id, ok: knowAt[s.id][h] <= t }))
	}));
	return { pk, bursts, nodes };
}
