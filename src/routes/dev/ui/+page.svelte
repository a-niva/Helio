<script lang="ts">
	import {
		Banner,
		Button,
		HazardBar,
		HoldTimer,
		LineChart,
		MicIndicator,
		Posture,
		RestRing,
		RirPills,
		SetList,
		Sheet,
		Stepper,
		UndoToast,
		VoiceCounter,
		type ChartPoint,
		type SetRow
	} from '$lib/ui';

	let load = $state(24);
	let reps = $state(12);
	let capped = $state(10);
	let plain = $state(20);
	let rir = $state<number | null>(2);
	let rirEmpty = $state<number | null>(null);
	let sheetOpen = $state(false);
	let toastKey = $state(0);
	let toastOn = $state(true);
	let counter = $state(8);
	let hold = $state(38);
	let rest = $state(52);

	const sets: SetRow[] = [
		{ text: '24 kg × 12', note: 'rés. 3', status: 'done' },
		{ text: '24 kg × 12', note: 'rés. 2', status: 'done' },
		{ text: '', status: 'active' },
		{ text: '24 kg × 11', status: 'todo' }
	];

	const points: ChartPoint[] = [
		{ x: 0, y: 6, label: 'sept.' },
		{ x: 1, y: 6.5 },
		{ x: 2, y: 6.5 },
		{ x: 3, y: 7.5, record: true },
		{ x: 4, y: 8 },
		{ x: 5, y: 8, label: 'oct.' },
		{ x: 6, y: 8.5, record: true },
		{ x: 7, y: 9 },
		{ x: 8, y: 9.5, label: 'nov.' },
		{ x: 9, y: 9.5 },
		{ x: 10, y: 10, record: true },
		{ x: 11, y: 10.5, label: 'déc.', record: true }
	];

	function showToast() {
		toastOn = false;
		queueMicrotask(() => {
			toastKey += 1;
			toastOn = true;
		});
	}
</script>

<svelte:head><title>Helio — catalogue UI</title></svelte:head>

<main class="page">
	<h1 class="h1">Catalogue UI</h1>

	<section>
		<h2>Button</h2>
		<div class="col">
			<Button size="xl">Série faite</Button>
			<Button>Valider</Button>
			<Button variant="ghost">Remplacer</Button>
			<Button disabled>Désactivé</Button>
			<Button variant="ghost" disabled>Ghost désactivé</Button>
		</div>
	</section>

	<section>
		<h2>Stepper</h2>
		<div class="col">
			<Stepper label="Charge" bind:value={load} step={2} min={0} max={40} unit="kg" />
			<Stepper label="Répétitions" bind:value={reps} source="coach" min={1} max={30} />
			<Stepper label="Au maximum" bind:value={capped} max={10} />
			<Stepper label="Pas décimal" bind:value={plain} step={2.5} min={0} />
		</div>
	</section>

	<section>
		<h2>RirPills</h2>
		<div class="col">
			<RirPills bind:value={rir} />
			<RirPills bind:value={rirEmpty} suggested={2} />
		</div>
	</section>

	<section>
		<h2>VoiceCounter</h2>
		<div class="row">
			<div class="cell">
				<VoiceCounter value={12} state="ghost" size="large" /><small>ghost</small>
			</div>
			<div class="cell">
				<VoiceCounter value={counter} state="counting" size="large" /><small>counting</small>
			</div>
			<div class="cell">
				<VoiceCounter value={16} state="over" size="large" /><small>over</small>
			</div>
		</div>
		<div class="row">
			<Button variant="ghost" onclick={() => (counter += 1)}>+1</Button>
		</div>
	</section>

	<section>
		<h2>RestRing</h2>
		<div class="row">
			<RestRing remaining={52} total={90} note="appris" />
			<RestRing remaining={2} total={90} />
			<RestRing remaining={-72} total={90} />
		</div>
	</section>

	<section>
		<h2>HoldTimer</h2>
		<div class="col">
			<HoldTimer elapsed={hold} target={45} previous="0:41 · 0:44 · 0:39" />
			<Button variant="ghost" onclick={() => (hold = hold >= 45 ? 12 : 46)}>Basculer cible</Button>
		</div>
	</section>

	<section>
		<h2>Sheet</h2>
		<Button variant="ghost" onclick={() => (sheetOpen = true)}>Ouvrir la feuille</Button>
		<Sheet bind:open={sheetOpen} label="Chargement">
			<p class="sheet-p">Haltère : passer de 20 à 24 kg, un disque de 2 kg de chaque côté.</p>
			<Button onclick={() => (sheetOpen = false)}>OK</Button>
		</Sheet>
	</section>

	<section>
		<h2>UndoToast</h2>
		<Button variant="ghost" onclick={showToast}>Afficher (5 s)</Button>
		<div class="toast-box">
			{#key toastKey}
				{#if toastOn}
					<UndoToast
						contained
						message="Série 3 enregistrée"
						onundo={() => (toastOn = false)}
						onexpire={() => (toastOn = false)}
					/>
				{/if}
			{/key}
		</div>
	</section>

	<section>
		<h2>MicIndicator</h2>
		<div class="col">
			<MicIndicator state="off" />
			<MicIndicator state="listening" level={0.4} />
			<MicIndicator state="heard" text="… dix · onze · douze" />
			<MicIndicator state="keyword" text="STOP · 12 reps" />
			<MicIndicator state="unavailable" text="micro refusé" />
			<MicIndicator state="listening" size="sm" />
		</div>
	</section>

	<section>
		<h2>SetList</h2>
		<SetList {sets} />
	</section>

	<section>
		<h2>Banner</h2>
		<div class="col">
			<Banner>Le coach propose 24 kg pour cette série.</Banner>
			<Banner variant="warning">Voix indisponible — touche l'écran pour valider</Banner>
		</div>
	</section>

	<section>
		<h2>LineChart</h2>
		<LineChart {points} label="Meilleure série de tractions, de 6 à 10,5 reps en 12 semaines" />
	</section>

	<section>
		<h2>Posture</h2>
		<div class="posture-demo">
			<Posture posed>
				<div class="pad"><VoiceCounter value={12} state="counting" /></div>
			</Posture>
		</div>
	</section>

	<h2 class="h1">Compositions</h2>

	<!-- 04 — série en main -->
	<div class="phone" data-testid="compo-04">
		<HazardBar />
		<div class="status"><span>18:24</span></div>
		<div class="scroll">
			<header class="hdr">
				<button class="pause" aria-label="Pause">❚❚</button>
				<span class="mono timer">12:40</span>
				<MicIndicator state="listening" size="sm" />
				<span class="mono dust small">1/5</span>
			</header>
			<h3 class="title">Goblet squat</h3>
			<div class="mono dust meta">4 × 8–12 · réserve cible <span class="plate">2</span></div>
			<div class="sl">
				<SetList {sets} />
			</div>
			<div class="lbl-row">
				<span class="label">Charge · <span class="swap">1 HALTÈRE</span></span><span
					class="mono dust small12"
				>
					max de ton matériel
				</span>
			</div>
			<div class="val">
				<Stepper label="Charge" value={24} step={2} min={0} max={24} />
			</div>
			<div class="label rl">Répétitions</div>
			<div class="val">
				<Stepper label="Répétitions" value={12} source="coach" min={1} max={30} />
			</div>
			<div class="mono dust recall">
				Jeudi · 24 × 11 &nbsp;·&nbsp; pose le téléphone pour compter à voix haute
			</div>
		</div>
		<div class="dock">
			<div class="dock-row">
				<Button variant="ghost">Chargement</Button>
				<Button variant="ghost">Remplacer</Button>
				<div class="more"><Button variant="ghost" label="Plus d'actions">···</Button></div>
			</div>
			<Button size="xl">
				Série faite
				<svg
					width="30"
					height="30"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="3.5"
					stroke-linecap="square"
				>
					<path d="M4 12.5l5 5L20 6.5" />
				</svg>
			</Button>
		</div>
	</div>

	<!-- 05 — série posée -->
	<div class="phone posed-bg" data-testid="compo-05">
		<HazardBar />
		<div class="status dim"><span>18:31</span></div>
		<Posture posed>
			<div class="posed-body">
				<div class="posed-head">
					<span class="title big">Pompes</span>
					<span class="mono serie">SÉRIE <b class="plate">2</b>/4</span>
				</div>
				<div class="mono dust meta">poids du corps · réserve cible 2</div>
				<div class="posed-mid">
					<div class="label wide">Reps</div>
					<div class="cnt"><VoiceCounter value={12} state="counting" /></div>
					<div class="mono tgt">
						<span class="dust">cible</span> 10–15 <span class="dust">· dernière fois</span> 14
					</div>
				</div>
				<div class="posed-mic">
					<MicIndicator state="heard" text="… dix · onze · douze" />
				</div>
				<div class="mono mute hint">
					« stop » pour finir · toucher l'écran = série faite · glisser ↓ = annuler
				</div>
			</div>
		</Posture>
	</div>

	<!-- 06 — repos -->
	<div class="phone" data-testid="compo-06">
		<HazardBar />
		<div class="status"><span>18:33</span></div>
		<div class="scroll nopad">
			<div class="rir-head">
				<span class="label">Pompes série 4 · 12 reps · réserve&nbsp;?</span><span
					class="mono dust small11"
				>
					facultatif
				</span>
			</div>
			<div class="rir"><RirPills bind:value={rir} label="Réserve" /></div>
			<div class="mono coach hint2">◆ dis un nombre dans les 10 s pour corriger le total</div>
			<div class="ring-wrap"><RestRing remaining={rest} total={90} note="appris" /></div>
			<div class="btns">
				<Button variant="ghost" onclick={() => (rest = Math.max(0, rest - 15))}>−15 s</Button>
				<Button variant="ghost" onclick={() => (rest += 30)}>+30 s</Button>
				<div class="skip"><Button variant="ghost">Passer</Button></div>
			</div>
			<div class="mono mute hint3">« stop » = passer le repos</div>
		</div>
		<div class="next">
			<div class="next-h">
				<span class="label">Ensuite · Rowing un bras</span><span class="mono dust small12">
					par côté
				</span>
			</div>
			<div class="next-v">
				<span class="nn">24 <small>kg</small> × 12</span>
				<span class="mono coach small13">tempo 3 s ↓</span>
			</div>
			<div class="mono small12 next-f">
				<span class="plate">20 → 24 kg</span>
				<span class="dust">· + 1 × 2 kg de chaque côté</span>
			</div>
		</div>
	</div>

	<!-- 07 — isométrique -->
	<div class="phone posed-bg" data-testid="compo-07">
		<HazardBar />
		<div class="status dim"><span>18:52</span></div>
		<Posture posed>
			<div class="posed-body">
				<div class="posed-head">
					<span class="title big">Gainage</span>
					<span class="mono serie">SÉRIE <b class="plate">1</b>/3</span>
				</div>
				<div class="mono dust meta">planche sur les avant-bras · cible 45 s</div>
				<div class="posed-mid">
					<HoldTimer elapsed={38} target={45} previous="0:41 · 0:44 · 0:39" />
				</div>
				<div class="posed-mic">
					<MicIndicator state="keyword" text="« STOP » pour arrêter" />
				</div>
				<div class="mono mute hint">
					lancé par « go » · décompte 3-2-1 · toucher l'écran = arrêter
				</div>
			</div>
		</Posture>
	</div>
</main>

<style>
	.page {
		padding: 20px;
		max-width: 430px;
		margin: 0 auto;
		overflow-x: clip;
	}
	.h1 {
		font: 900 40px var(--f-display);
		text-transform: uppercase;
		margin: 8px 0 16px;
	}
	h2 {
		font: 500 11px var(--f-mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--dust);
		margin-bottom: 10px;
	}
	section {
		margin-bottom: 28px;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.row {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
	}
	.cell {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.cell small {
		font: 500 11px var(--f-mono);
		color: var(--dust);
	}
	.toast-box {
		position: relative;
		height: 80px;
		margin-top: 12px;
	}
	.toast-box :global(.toast) {
		bottom: 12px;
	}
	.sheet-p {
		margin-bottom: 16px;
	}
	.posture-demo {
		background: var(--posed);
		height: 200px;
		display: flex;
	}
	.pad {
		margin: auto;
	}

	/* Frames (mockups/style.css .phone) */
	.phone {
		position: relative;
		width: 390px;
		max-width: 100%;
		height: 844px;
		background: var(--floor);
		overflow: hidden;
		display: flex;
		flex-direction: column;
		margin: 0 auto 32px;
	}
	.posed-bg {
		background: var(--posed);
	}
	.status {
		height: 44px;
		flex: none;
		display: flex;
		align-items: center;
		padding: 0 26px;
		font: 600 15px var(--f-body);
	}
	.status.dim {
		opacity: 0.6;
	}
	.scroll {
		flex: 1;
		min-height: 0;
		overflow: hidden;
		padding: 0 var(--pad) 12px;
	}
	.scroll.nopad {
		padding-bottom: 0;
	}
	.dock {
		flex: none;
		padding: 12px var(--pad) 28px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.dock-row {
		display: flex;
		gap: 8px;
	}
	.dock-row > :global(*) {
		flex: 1;
	}
	.dock-row > .more {
		flex: none;
		width: 64px;
	}
	.mono {
		font-family: var(--f-mono);
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.dust {
		color: var(--dust);
	}
	.mute {
		color: var(--mute);
	}
	.coach {
		color: var(--coach);
	}
	.plate {
		color: var(--plate);
	}
	.label {
		font: 500 11px/1.25 var(--f-mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--dust);
	}
	.title {
		font-family: var(--f-display);
		font-weight: 900;
		text-transform: uppercase;
		line-height: 0.9;
	}
	.meta {
		font-size: 13px;
	}
	.small {
		font-size: 13px;
	}
	.small11 {
		font-size: 11px;
	}
	.small12 {
		font-size: 12px;
	}
	.small13 {
		font-size: 13px;
	}

	/* 04 */
	.hdr {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 48px;
	}
	.pause {
		width: 48px;
		height: 48px;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r);
		border-bottom: 3px solid var(--edge-step);
		font: 700 16px/1 var(--f-body);
	}
	.timer {
		font-size: 17px;
	}
	.scroll .title {
		font-size: 54px;
		margin-top: 12px;
	}
	.scroll .meta {
		margin-top: 6px;
	}
	.sl {
		margin-top: 12px;
	}
	.lbl-row {
		margin-top: 18px;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.swap {
		font: 500 11px var(--f-mono);
		letter-spacing: 0.08em;
		border: 1px solid var(--line);
		padding: 3px 6px;
		border-radius: 2px;
		color: var(--dust);
	}
	.val {
		margin-top: 8px;
	}
	.rl {
		margin-top: 12px;
	}
	.rl + .val {
		margin-top: 6px;
	}
	.recall {
		font-size: 12px;
		text-align: center;
		margin-top: 10px;
	}
	.more :global(.btn) {
		padding: 0;
	}

	/* 05 / 07 */
	.posed-body {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		padding: 6px var(--pad) 0;
	}
	.posed-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.title.big {
		font-size: 44px;
	}
	.serie {
		font-size: 16px;
	}
	.posed-mid {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}
	.wide {
		letter-spacing: 0.3em;
	}
	.cnt {
		margin-top: 8px;
	}
	.tgt {
		font-size: 15px;
		margin-top: 14px;
	}
	.posed-mic {
		border-top: 1px solid var(--line);
		padding-top: 18px;
	}
	.hint {
		font-size: 11px;
		text-align: center;
		padding: 16px 0 26px;
		letter-spacing: 0.06em;
	}

	/* 06 */
	.rir-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		padding-top: 6px;
	}
	.rir {
		margin-top: 8px;
	}
	.hint2 {
		font-size: 11px;
		margin-top: 6px;
	}
	.ring-wrap {
		width: 240px;
		margin: 20px auto 0;
	}
	.btns {
		display: flex;
		gap: 8px;
		margin-top: 20px;
	}
	.btns > :global(.btn) {
		flex: 1;
	}
	.skip {
		flex: 1.3;
	}
	.skip :global(.btn) {
		border-color: var(--bone);
	}
	.hint3 {
		font-size: 11px;
		text-align: center;
		margin-top: 10px;
	}
	.next {
		background: var(--slab);
		border-top: 2px solid var(--line);
		padding: 10px var(--pad) 28px;
	}
	.next::before {
		content: '';
		display: block;
		width: 44px;
		height: 4px;
		background: var(--line);
		margin: 0 auto 16px;
	}
	.next-h {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.next-v {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		margin-top: 6px;
	}
	.nn {
		font: 800 42px/0.9 var(--f-display);
	}
	.nn small {
		font-size: 20px;
	}
	.next-f {
		margin-top: 6px;
	}
</style>
