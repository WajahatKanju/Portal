<script lang="ts">
	import qrcode from 'qrcode-generator';

	let { value, label = 'QR code' }: { value: string; label?: string } = $props();

	// Drawn in the browser from the value. Nothing is sent to a third party.
	const src = $derived.by(() => {
		const qr = qrcode(0, 'M');
		qr.addData(value);
		qr.make();
		const svg = qr.createSvgTag({ scalable: true, margin: 0 });
		return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
	});
</script>

<img class="qr" {src} alt={label} />

<style>
	.qr {
		display: block;
		box-sizing: border-box;
		width: 220px;
		height: 220px;
		margin: 12px 0;
		padding: 12px;
		background: #fff; /* scanners need a light quiet zone, even in dark theme */
		border-radius: 12px;
	}
</style>
