<script lang="ts">
	import type { AuthApi, Sent } from '../client';
	import { normalizePhone } from '../phone';
	import {
		caretForDigits,
		COUNTRY_OPTIONS,
		countDigits,
		DEFAULT_COUNTRY,
		detectCountry,
		flagOf,
		formatPhoneInput,
		switchCountry
	} from '../phone-format';

	let {
		api,
		value = $bindable(''),
		onsent,
		subtitle = "Use your mobile number. We'll text you a code.",
		submitLabel = 'Send code',
		busyLabel = 'Sending…',
		children
	}: {
		api: Pick<AuthApi, 'sendCode'>;
		value?: string;
		onsent: (sent: Sent) => void;
		subtitle?: string;
		submitLabel?: string;
		busyLabel?: string;
		children?: import('svelte').Snippet;
	} = $props();

	let error = $state<string | null>(null);
	let loading = $state(false);
	let input = $state<HTMLInputElement>();

	// Nothing typed yet means Pakistan; a code we do not know shows a globe.
	const country = $derived(detectCountry(value) ?? (value ? null : DEFAULT_COUNTRY));
	const valid = $derived(normalizePhone(value) !== null);
	const unknownCode = $derived(!country && value.startsWith('+') && value.length > 3);

	$effect(() => {
		input?.focus();
	});

	/** Formats as the owner types, keeping the caret next to the digit they just touched. */
	function onInput(event: Event) {
		const el = event.currentTarget as HTMLInputElement;
		const digitsBeforeCaret = countDigits(el.value.slice(0, el.selectionStart ?? el.value.length));
		const next = formatPhoneInput(el.value);

		value = next;
		if (el.value !== next) el.value = next;

		const at = caretForDigits(next, digitsBeforeCaret);
		try {
			el.setSelectionRange(at, at);
		} catch {
			/* some input types refuse selection; the caret simply stays put */
		}
		if (error) error = null;
	}

	function pickCountry(event: Event) {
		const iso = (event.currentTarget as HTMLSelectElement).value;
		value = switchCountry(value, iso);
		error = null;
		input?.focus();
		const end = value.length;
		try {
			input?.setSelectionRange(end, end);
		} catch {
			/* caret stays put */
		}
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;
		error = null;

		if (!normalizePhone(value)) {
			error = 'Enter a valid mobile number, like 0300 1234567.';
			input?.focus();
			return;
		}

		loading = true;
		const result = await api.sendCode(value);
		loading = false;

		if (result.ok) {
			onsent(result.value);
		} else {
			error = result.failure.message;
			input?.focus();
		}
	}
</script>

<div class="login-step">
	<header>
		<h2 id="login-title">Sign in to Portal</h2>
		<p class="muted">{subtitle}</p>
	</header>

	<form class="login-form" onsubmit={submit} novalidate>
		<div class="field">
			<label for="login-phone">Mobile number</label>
			<div class="phone-field" data-valid={valid} data-invalid={!!error}>
				<div class="cc">
					<span class="cc-face" aria-hidden="true">
						<span class="flag">{country ? flagOf(country.iso) : '🌐'}</span>
						<span class="dial">{country ? `+${country.dial}` : '+'}</span>
						<span class="chev">▾</span>
					</span>
					<select class="cc-select" aria-label="Country code" value={country?.iso ?? ''} onchange={pickCountry}>
						{#if !country}<option value="" disabled>Choose a country</option>{/if}
						{#each COUNTRY_OPTIONS as c (c.iso)}
							<option value={c.iso}>{flagOf(c.iso)} {c.name} (+{c.dial})</option>
						{/each}
					</select>
				</div>
				<input
					id="login-phone"
					class="input"
					name="phone"
					type="tel"
					inputmode="tel"
					autocomplete="tel"
					placeholder="0300 1234567"
					bind:this={input}
					{value}
					oninput={onInput}
					aria-invalid={!!error}
					aria-describedby={error ? 'phone-error' : 'phone-hint'}
				/>
			</div>
			{#if error}
				<span class="error" id="phone-error" role="alert">{error}</span>
			{:else}
				<span class="hint" id="phone-hint" aria-live="polite">
					{#if unknownCode}
						Country code not recognised. Pick a country from the list on the left.
					{:else if country && value}
						{#if valid}<span class="ok" aria-hidden="true">✓</span>{/if}
						{country.name} · +{country.dial}
					{:else}
						Not in Pakistan? Tap the flag to choose another country.
					{/if}
				</span>
			{/if}
		</div>
		{@render children?.()}
		<button class="btn primary" disabled={loading}>{loading ? busyLabel : submitLabel}</button>
	</form>
</div>
