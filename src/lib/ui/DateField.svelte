<script lang="ts">
	let {
		value = $bindable(''),
		name = undefined,
		id = undefined,
		required = false,
		disabled = false,
		min = undefined,
		max = undefined,
		placeholder = 'Pick a date',
		weekStart = 1,
		class: className = ''
	}: {
		value?: string;
		name?: string;
		id?: string;
		required?: boolean;
		disabled?: boolean;
		min?: string;
		max?: string;
		placeholder?: string;
		weekStart?: 0 | 1;
		class?: string;
	} = $props();

	type View = 'days' | 'months' | 'years';

	const pad = (n: number) => String(n).padStart(2, '0');
	const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	const fromIso = (iso: string): Date | null => {
		const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
		if (!m) return null;
		const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
		return toIso(d) === iso ? d : null;
	};
	const isOff = (iso: string) => (!!min && iso < min) || (!!max && iso > max);
	// A whole span (a month or a year) is off only when every day in it is outside min/max.
	const spanOff = (first: string, last: string) => (!!min && last < min) || (!!max && first > max);

	const now = new Date();
	const today = toIso(now);
	const todayY = now.getFullYear();
	const todayM = now.getMonth();
	const shortFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
	const longFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
	const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
	const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
	const monthNameFmt = new Intl.DateTimeFormat(undefined, { month: 'short' });
	const monthNames = Array.from({ length: 12 }, (_, i) => monthNameFmt.format(new Date(2024, i, 1)));

	let root = $state<HTMLElement>();
	let trigger = $state<HTMLButtonElement>();
	let grid = $state<HTMLElement>();
	let open = $state(false);
	let above = $state(false);
	let view = $state<View>('days');
	let viewY = $state(todayY);
	let viewM = $state(todayM);
	let yearStart = $state(todayY - (todayY % 12));
	let focusIso = $state('');

	const selectedDate = $derived(fromIso(value));
	const label = $derived(selectedDate ? shortFmt.format(selectedDate) : '');
	const title = $derived(
		view === 'days'
			? monthFmt.format(new Date(viewY, viewM, 1))
			: view === 'months'
				? String(viewY)
				: `${yearStart} – ${yearStart + 11}`
	);
	const prevLabel = $derived(view === 'days' ? 'Previous month' : view === 'months' ? 'Previous year' : 'Earlier years');
	const nextLabel = $derived(view === 'days' ? 'Next month' : view === 'months' ? 'Next year' : 'Later years');

	// 2024-01-01 is a Monday
	const weekdays = $derived(
		Array.from({ length: 7 }, (_, i) => weekdayFmt.format(new Date(2024, 0, 1 + ((i + weekStart + 6) % 7))))
	);
	const days = $derived.by(() => {
		const lead = (new Date(viewY, viewM, 1).getDay() - weekStart + 7) % 7;
		return Array.from({ length: 42 }, (_, i) => {
			const d = new Date(viewY, viewM, 1 - lead + i);
			const iso = toIso(d);
			return { iso, day: d.getDate(), outside: d.getMonth() !== viewM, off: isOff(iso), long: longFmt.format(d) };
		});
	});
	const months = $derived(
		monthNames.map((name, i) => ({
			i,
			name,
			off: spanOff(toIso(new Date(viewY, i, 1)), toIso(new Date(viewY, i + 1, 0))),
			selected: selectedDate?.getFullYear() === viewY && selectedDate?.getMonth() === i,
			current: viewY === todayY && i === todayM
		}))
	);
	const years = $derived(
		Array.from({ length: 12 }, (_, k) => {
			const y = yearStart + k;
			const p = String(y).padStart(4, '0');
			return {
				y,
				off: spanOff(`${p}-01-01`, `${p}-12-31`),
				selected: selectedDate?.getFullYear() === y,
				current: y === todayY
			};
		})
	);
	const tabIso = $derived(
		days.some((d) => d.iso === focusIso && !d.outside) ? focusIso : toIso(new Date(viewY, viewM, 1))
	);

	function show(iso: string) {
		const d = fromIso(iso);
		if (d) {
			viewY = d.getFullYear();
			viewM = d.getMonth();
		}
	}
	function syncFocus() {
		const d = fromIso(focusIso) ?? new Date();
		const last = new Date(viewY, viewM + 1, 0).getDate();
		focusIso = toIso(new Date(viewY, viewM, Math.min(d.getDate(), last)));
	}
	function openPopup() {
		if (disabled) return;
		const start = fromIso(value) ? value : today;
		show(start);
		focusIso = start;
		view = 'days';
		const r = trigger?.getBoundingClientRect();
		above = !!r && r.bottom + 400 > innerHeight && r.top > 400;
		open = true;
	}
	function closePopup(refocus = true) {
		open = false;
		if (refocus) trigger?.focus();
	}
	function pick(iso: string) {
		value = iso;
		closePopup();
	}
	function shiftMonth(delta: number) {
		const d = new Date(viewY, viewM + delta, 1);
		viewY = d.getFullYear();
		viewM = d.getMonth();
	}
	function shiftYear(delta: number) {
		viewY += delta;
	}
	function goPrev() {
		if (view === 'days') shiftMonth(-1);
		else if (view === 'months') shiftYear(-1);
		else yearStart -= 12;
	}
	function goNext() {
		if (view === 'days') shiftMonth(1);
		else if (view === 'months') shiftYear(1);
		else yearStart += 12;
	}
	function cycleView() {
		if (view === 'days') view = 'months';
		else if (view === 'months') {
			yearStart = viewY - (viewY % 12);
			view = 'years';
		} else view = 'days';
	}
	function pickMonth(i: number) {
		viewM = i;
		view = 'days';
		syncFocus();
	}
	function pickYear(y: number) {
		viewY = y;
		view = 'months';
	}
	function moveTo(iso: string) {
		if (isOff(iso)) return;
		focusIso = iso;
		show(iso);
	}
	function moveDays(delta: number) {
		const d = fromIso(focusIso) ?? new Date();
		d.setDate(d.getDate() + delta);
		moveTo(toIso(d));
	}
	function moveMonths(delta: number) {
		const d = fromIso(focusIso) ?? new Date();
		const last = new Date(d.getFullYear(), d.getMonth() + delta + 1, 0).getDate();
		moveTo(toIso(new Date(d.getFullYear(), d.getMonth() + delta, Math.min(d.getDate(), last))));
	}
	function onGridKey(e: KeyboardEvent) {
		const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
		if (e.key in steps) {
			e.preventDefault();
			moveDays(steps[e.key]);
		} else if (e.key === 'PageUp') {
			e.preventDefault();
			moveMonths(e.shiftKey ? -12 : -1);
		} else if (e.key === 'PageDown') {
			e.preventDefault();
			moveMonths(e.shiftKey ? 12 : 1);
		}
	}
	function onKey(e: KeyboardEvent) {
		if (open && e.key === 'Escape') {
			e.stopPropagation();
			if (view !== 'days') view = 'days';
			else closePopup();
		}
	}
	function onFocusOut(e: FocusEvent) {
		const next = e.relatedTarget as Node | null;
		if (open && next && root && !root.contains(next)) open = false;
	}
	function onWindowPointer(e: PointerEvent) {
		if (open && root && !root.contains(e.target as Node)) open = false;
	}

	// Move keyboard focus onto the chosen day whenever the day grid is showing.
	$effect(() => {
		if (!open) return;
		const iso = focusIso;
		grid?.querySelector<HTMLElement>(`[data-iso="${iso}"]`)?.focus();
	});
</script>

<svelte:window onpointerdown={onWindowPointer} />

<!-- Delegated Escape / focus-out handling only; the interactive controls are the buttons inside. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="datefield {className}" role="group" bind:this={root} onkeydown={onKey} onfocusout={onFocusOut}>
	<button
		type="button"
		{id}
		class="input trigger"
		class:empty={!label}
		{disabled}
		aria-haspopup="dialog"
		aria-expanded={open}
		bind:this={trigger}
		onclick={() => (open ? closePopup(false) : openPopup())}
	>
		<span class="text">{label || placeholder}</span>
		<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			<rect x="3.5" y="5" width="17" height="15.5" rx="3" />
			<path d="M8 3v4M16 3v4M3.5 10h17" />
		</svg>
	</button>

	<!-- Keeps the form value and the "required" check working like a normal field. -->
	<input class="proxy" tabindex="-1" aria-hidden="true" autocomplete="off" {name} {required} {disabled} {value} onfocus={() => trigger?.focus()} />

	{#if open}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
		<div class="popup" class:above role="dialog" aria-label="Choose a date" tabindex="-1" onclick={(e) => e.preventDefault()}>
			<div class="head">
				{#if view === 'days'}
					<button type="button" class="nav" aria-label="Previous year" onclick={() => shiftYear(-1)}>
						<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 6l-6 6 6 6M18 6l-6 6 6 6" /></svg>
					</button>
				{/if}
				<button type="button" class="nav" aria-label={prevLabel} onclick={goPrev}>
					<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
				</button>
				<button type="button" class="month" aria-live="polite" aria-label="{title}, change view" onclick={cycleView}>
					{title}
					<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
				</button>
				<button type="button" class="nav" aria-label={nextLabel} onclick={goNext}>
					<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
				</button>
				{#if view === 'days'}
					<button type="button" class="nav" aria-label="Next year" onclick={() => shiftYear(1)}>
						<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 6l6 6-6 6M6 6l6 6-6 6" /></svg>
					</button>
				{/if}
			</div>

			{#if view === 'days'}
				<div class="body">
					<div class="week" aria-hidden="true">
						{#each weekdays as w, i (i)}<span>{w}</span>{/each}
					</div>
					<div class="grid" role="group" bind:this={grid} onkeydown={onGridKey}>
						{#each days as day (day.iso)}
							<button
								type="button"
								class="day"
								class:outside={day.outside}
								class:today={day.iso === today}
								class:selected={day.iso === value}
								data-iso={day.iso}
								tabindex={day.iso === tabIso ? 0 : -1}
								disabled={day.off}
								aria-label={day.long}
								aria-pressed={day.iso === value}
								aria-current={day.iso === today ? 'date' : undefined}
								onfocus={() => (focusIso = day.iso)}
								onclick={() => pick(day.iso)}
							>{day.day}</button>
						{/each}
					</div>
				</div>
			{:else if view === 'months'}
				<div class="cells">
					{#each months as m (m.i)}
						<button type="button" class="cell" class:today={m.current} class:selected={m.selected} disabled={m.off} aria-pressed={m.selected} onclick={() => pickMonth(m.i)}>{m.name}</button>
					{/each}
				</div>
			{:else}
				<div class="cells">
					{#each years as y (y.y)}
						<button type="button" class="cell" class:today={y.current} class:selected={y.selected} disabled={y.off} aria-pressed={y.selected} onclick={() => pickYear(y.y)}>{y.y}</button>
					{/each}
				</div>
			{/if}

			<div class="foot">
				{#if !required}
					<button type="button" class="link" disabled={!value} onclick={() => { value = ''; closePopup(); }}>Clear</button>
				{:else}
					<span></span>
				{/if}
				<button type="button" class="link" disabled={isOff(today)} onclick={() => pick(today)}>Today</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.datefield {
		position: relative;
	}

	/* The closed box uses your .input look; these only fill gaps if .input is missing something. */
	.trigger {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		inline-size: 100%;
		text-align: start;
		font: inherit;
	}
	:where(.trigger) {
		color: var(--text);
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--r-control);
		padding: var(--space-3) var(--space-4);
	}
	.trigger.empty .text {
		color: var(--muted);
	}
	.icon {
		flex: none;
		color: var(--muted);
	}
	.proxy {
		position: absolute;
		inset-block-end: 0;
		inset-inline-start: 0;
		inline-size: 1px;
		block-size: 1px;
		padding: 0;
		border: 0;
		opacity: 0;
		pointer-events: none;
	}

	.popup {
		position: absolute;
		inset-inline-start: 0;
		top: calc(100% + 6px);
		z-index: 60;
		inline-size: 19rem;
		max-inline-size: calc(100vw - 2rem);
		padding: var(--space-3);
		background: var(--elevated);
		color: var(--text);
		border: 1px solid var(--border-gold);
		border-radius: var(--r-card);
		box-shadow: var(--shadow-lift);
	}
	.popup.above {
		top: auto;
		bottom: calc(100% + 6px);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 2px;
		margin-block-end: var(--space-2);
	}
	.month {
		display: inline-flex;
		flex: 1 1 auto;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-inline-size: 0;
		padding: var(--space-1) var(--space-2);
		border: 0;
		border-radius: var(--r-control);
		background: transparent;
		color: var(--text);
		font: inherit;
		font-weight: 600;
		transition: background var(--dur-fast) var(--ease);
	}
	.month:hover {
		background: var(--primary-tint);
	}
	.nav {
		display: grid;
		flex: none;
		place-items: center;
		inline-size: 1.9rem;
		block-size: 1.9rem;
		padding: 0;
		border: 0;
		border-radius: var(--r-control);
		background: transparent;
		color: var(--muted);
		transition: background var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
	}
	.nav:hover {
		background: var(--primary-tint);
		color: var(--primary);
	}

	.body {
		min-block-size: 16.2rem;
	}
	.week,
	.grid {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 2px;
		text-align: center;
	}
	.week span {
		padding-block: var(--space-1);
		font-size: 0.75rem;
		color: var(--muted);
	}
	.day {
		aspect-ratio: 1;
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--r-control);
		background: transparent;
		color: var(--text);
		font: inherit;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
		transition: background var(--dur-fast) var(--ease);
	}
	.day:hover:not(:disabled) {
		background: var(--primary-tint);
	}
	.day.outside {
		color: var(--muted);
		opacity: 0.55;
	}
	.day.today {
		border-color: var(--border-gold);
	}
	.day.selected {
		background: var(--primary);
		border-color: var(--primary);
		color: var(--on-primary);
		font-weight: 600;
		opacity: 1;
	}
	.day.selected:hover:not(:disabled) {
		background: var(--primary-hover);
	}
	.day:disabled {
		opacity: 0.3;
	}

	/* month and year pickers */
	.cells {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		grid-template-rows: repeat(4, 1fr);
		gap: 6px;
		block-size: 16.2rem;
	}
	.cell {
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--r-control);
		background: transparent;
		color: var(--text);
		font: inherit;
		font-variant-numeric: tabular-nums;
		transition: background var(--dur-fast) var(--ease);
	}
	.cell:hover:not(:disabled) {
		background: var(--primary-tint);
	}
	.cell.today {
		border-color: var(--border-gold);
	}
	.cell.selected {
		background: var(--primary);
		border-color: var(--primary);
		color: var(--on-primary);
		font-weight: 600;
	}
	.cell.selected:hover:not(:disabled) {
		background: var(--primary-hover);
	}
	.cell:disabled {
		opacity: 0.3;
	}

	.day:focus-visible,
	.cell:focus-visible,
	.nav:focus-visible,
	.month:focus-visible,
	.link:focus-visible {
		outline: 2px solid var(--primary);
		outline-offset: 1px;
	}

	.foot {
		display: flex;
		justify-content: space-between;
		margin-block-start: var(--space-2);
		padding-block-start: var(--space-2);
		border-top: 1px solid var(--border-subtle);
	}
	.link {
		padding: var(--space-1) var(--space-2);
		border: 0;
		border-radius: 6px;
		background: transparent;
		color: var(--primary);
		font: inherit;
		font-size: 0.875rem;
	}
	.link:hover:not(:disabled) {
		background: var(--primary-tint);
	}
	.link:disabled {
		opacity: 0.4;
	}
</style>
