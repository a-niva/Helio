<script lang="ts">
	import { onMount } from 'svelte';
	import HourglassFill from '$lib/ui/HourglassFill.svelte';
	import RepColumn from '$lib/ui/RepColumn.svelte';
	import {
		Banner,
		Button,
		Chip,
		CoachBadge,
		CoachValue,
		ExerciseRow,
		FitTitle,
		GhostDigits,
		HoldTimer,
		HoldToConfirm,
		Icon,
		LineChart,
		MicIndicator,
		PosedLayout,
		Posture,
		RangeGauge,
		RecordStamp,
		RestRing,
		RirPills,
		SessionHeader,
		SessionProgress,
		SessionRail,
		SetList,
		Sheet,
		EmptyState,
		Stepper,
		TextAction,
		Toast,
		VoiceCounter,
		fmt,
		getTheme,
		scrollFade,
		setTheme,
		STR,
		subscribeTheme,
		withTransition,
		celebrate,
		type CelebrateKind,
		type ChartPoint,
		type IconName,
		type SetRow,
		type ThemeMode
	} from '$lib/ui';

	let theme = $state<ThemeMode>('dark');
	onMount(() => {
		theme = getTheme();
		return subscribeTheme((m) => (theme = m));
	});

	let load = $state(24);
	let reps = $state(12);
	let capped = $state(10);
	let plain = $state(20);
	let rir = $state<number | null>(2);
	let rirEmpty = $state<number | null>(null);
	let e1Chip = $state('a');
	let e1Load = $state(20);
	let sheetOpen = $state(false);
	let sheetHalf = $state(false);
	let toastKey = $state(0);
	let toastOn = $state(true);
	let counter = $state(8);
	let rest = $state(52);
	let whyCount = $state(0);
	let holdCount = $state(0);
	let lockedCount = $state(0);
	let lockUntil = $state(0);
	let moved = $state(false);
	let paused = $state(false);
	let stampEl = $state<HTMLElement>();
	let stampKind = $state<CelebrateKind>('set');
	let badgeCount = $state(0);

	function replay(kind: CelebrateKind) {
		stampKind = kind;
		if (stampEl) celebrate(stampEl, kind);
	}

	const icons: IconName[] = [
		'pause',
		'play',
		'check',
		'more',
		'close',
		'plus',
		'minus',
		'back',
		'forward',
		'down',
		'info',
		'alert',
		'mic',
		'mic-off',
		'diamond',
		'square',
		'record'
	];

	const sets: SetRow[] = [
		{ text: '24 kg × 12', note: '3 en réserve', status: 'done' },
		{ text: '24 kg × 12', note: '2 en réserve', status: 'done' },
		{ text: '', status: 'active' },
		{ text: '24 kg × 11', status: 'todo' }
	];

	const points: ChartPoint[] = [
		{ x: 0, y: 6, label: 'sept.' },
		{ x: 1, y: 6.5 },
		{ x: 2, y: 6.5 },
		{ x: 3, y: 7.5 },
		{ x: 4, y: 8 },
		{ x: 5, y: 8, label: 'oct.' },
		{ x: 6, y: 8.5 },
		{ x: 7, y: 9 },
		{ x: 8, y: 9.5, label: 'nov.' },
		{ x: 9, y: 9.5 },
		{ x: 10, y: 10 },
		{ x: 11, y: 10.5, label: 'déc.' }
	];

	const longName = 'Développé couché incliné aux haltères prise neutre';
	const maxHint = fmt(STR['L-19'].text, { load: 24 });

	function showToast() {
		toastOn = false;
		queueMicrotask(() => {
			toastKey += 1;
			toastOn = true;
		});
	}

	function armLock() {
		lockUntil = Date.now() + 1500;
	}
</script>

<svelte:head><title>Helio — catalogue UI</title></svelte:head>

<main class="page">
	<h1 class="t-h1">Catalogue UI</h1>

	<section data-testid="ui-theme">
		<h2>Thème</h2>
		<div class="row">
			{#each [['dark', 'Sombre'], ['light', 'Clair'], ['system', 'Système']] as [m, name] (m)}
				<Chip
					text
					selected={theme === m}
					role="radio"
					testid={`theme-${m}`}
					onclick={() => setTheme(m as ThemeMode)}
				>
					{name}
				</Chip>
			{/each}
		</div>
	</section>

	<section data-testid="ui-socle-v4">
		<h2>Socle v4 · SessionProgress</h2>
		<div class="v4-stack">
			<SessionHeader elapsed={0} done={0} total={5} voice="listening" />
			<SessionHeader elapsed={0} done={2} total={5} current={3} voice="listening" />
			<SessionHeader elapsed={0} done={5} total={5} voice="listening" />
			<SessionHeader elapsed={0} done={2} total={5} current={3} voice="off" voiceAlert />
			<div class="v4-pad"><SessionProgress done={1} total={9} current={2} /></div>
		</div>

		<h2>GhostDigits</h2>
		<div class="v4-ghosts" data-testid="ui-ghost-digits">
			<span class="v4-giant"><GhostDigits text="8" cells={2} /></span>
			<span class="v4-giant"><GhostDigits text="1:24" /></span>
			<span class="v4-giant"><GhostDigits text="10:00" /></span>
		</div>

		<h2>CoachBadge</h2>
		<div class="row v4-badges">
			<span class="t-h2">24&nbsp;kg</span>
			<CoachBadge text="↑2 kg" onclick={() => (badgeCount += 1)} />
			<span class="t-h2">× 12</span>
			<CoachBadge text="+1 rep" onclick={() => (badgeCount += 1)} testid="coach-badge-rep" />
			<CoachBadge text="↓" />
		</div>
		<p class="t-data dust">
			Pourquoi ce changement&nbsp;? ouvert <span data-testid="badge-count">{badgeCount}</span> fois
		</p>

		<h2>celebrate()</h2>
		<div class="v4-celebrate">
			<span
				bind:this={stampEl}
				class="v4-stamp"
				class:record={stampKind === 'record'}
				data-testid="celebrate-target"
			>
				{stampKind === 'record' ? 'Record' : '✓ Série enregistrée'}
			</span>
			<div class="row">
				<Button variant="ghost" testid="celebrate-set" onclick={() => replay('set')}>
					Rejouer : série
				</Button>
				<Button variant="ghost" testid="celebrate-record" onclick={() => replay('record')}>
					Rejouer : record
				</Button>
			</div>
		</div>
	</section>

	<section data-testid="ui-button">
		<h2>Button</h2>
		<div class="col">
			<Button size="xl">Série faite</Button>
			<Button variant="solid">Passer</Button>
			<Button variant="ghost">Remplacer</Button>
			<Button variant="text">Plus tard, au doigt</Button>
			<Button variant="danger">Abandonner</Button>
			<Button disabled>Désactivé</Button>
			<Button variant="ghost" disabled>Ghost désactivé</Button>
		</div>
	</section>

	<section data-testid="ui-stepper">
		<h2>Stepper</h2>
		<div class="col">
			<Stepper label="Charge" bind:value={load} step={2} min={0} max={40} unit="kg" />
			<Stepper
				label="Répétitions proposées"
				bind:value={reps}
				source="coach"
				min={1}
				max={30}
				onwhy={() => (whyCount += 1)}
			/>
			<Stepper
				label="Au maximum"
				bind:value={capped}
				max={10}
				{maxHint}
				hintLink={{ label: STR['L-19'].link, onclick: () => (whyCount += 100) }}
			/>
			<Stepper label="Pas décimal" bind:value={plain} step={2.5} min={0} />
		</div>
		<p class="t-data dust">
			Pourquoi ? ouvert <span data-testid="why-count">{whyCount}</span> fois
		</p>
	</section>

	<section data-testid="ui-chip">
		<h2>Chip · RirPills</h2>
		<div class="col">
			<div class="row">
				<Chip role="button">Neutre</Chip>
				<Chip role="button" proposed testid="chip-proposed">Proposé</Chip>
				<Chip role="button" selected testid="chip-selected">Choisi</Chip>
			</div>
			<RirPills bind:value={rir} />
			<RirPills bind:value={rirEmpty} suggested={2} />
		</div>
	</section>

	<section data-testid="ui-counter">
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

	<section data-testid="ui-gauge">
		<h2>RangeGauge</h2>
		<RangeGauge value={4} low={10} high={15} />
		<RangeGauge value={12} low={10} high={15} />
		<RangeGauge value={17} low={10} high={15} />
		<RangeGauge value={12} low={10} high={15} posed />
	</section>

	<section data-testid="ui-v1">
		<h2>RepColumn · HourglassFill</h2>
		<div class="row">
			<div class="v1-col"><RepColumn value={12} min={8} max={12} planned /></div>
			<div class="v1-col"><RepColumn value={6} min={8} max={12} /></div>
			<div class="v1-col"><RepColumn value={14} min={8} max={12} /></div>
		</div>
		<div class="v1-hg">
			<HourglassFill fraction={0.6} />
			<span class="v1-hg-t">0:36 · 60 %</span>
		</div>
	</section>

	<section data-testid="ui-rest">
		<h2>RestRing</h2>
		<div class="row">
			<RestRing remaining={52} total={90} note="habituel" posed={false} />
			<RestRing remaining={8} total={90} posed={false} />
			<RestRing remaining={-72} total={90} posed={false} />
		</div>
	</section>

	<section data-testid="ui-hold-timer">
		<h2>HoldTimer</h2>
		<div class="col">
			<HoldTimer elapsed={38} target={45} previous="0:41 · 0:44 · 0:39" />
			<HoldTimer elapsed={47} target={45} />
		</div>
	</section>

	<section data-testid="ui-hold">
		<h2>HoldToConfirm</h2>
		<div class="col">
			<HoldToConfirm onconfirm={() => (holdCount += 1)}>
				<div class="zone">{STR['L-06']}</div>
			</HoldToConfirm>
			<p class="t-data dust">Validations <span data-testid="hold-count">{holdCount}</span></p>
			<HoldToConfirm
				testid="hold-zone-locked"
				disabledUntil={lockUntil}
				exclude="[data-no-hold]"
				onconfirm={() => (lockedCount += 1)}
			>
				<div class="zone">
					Zone verrouillée 1,5 s
					<button type="button" class="nohold" data-no-hold data-testid="hold-excluded">±</button>
				</div>
			</HoldToConfirm>
			<Button variant="ghost" testid="hold-arm" onclick={armLock}>Verrouiller 1,5 s</Button>
			<p class="t-data dust">
				Validations <span data-testid="hold-locked-count">{lockedCount}</span>
			</p>
		</div>
	</section>

	<section data-testid="ui-sheet">
		<h2>Sheet</h2>
		<div class="col">
			<Button variant="ghost" testid="sheet-open" onclick={() => (sheetOpen = true)}>
				Ouvrir la feuille
			</Button>
			<Button variant="ghost" testid="sheet-open-half" onclick={() => (sheetHalf = true)}>
				Ouvrir à 50 %
			</Button>
		</div>
		<Sheet bind:open={sheetOpen} label="Régler la charge" title="Régler la charge">
			<p class="sheet-p">Haltère : passer de 20 à 24 kg, un disque de 2 kg de chaque côté.</p>
			<Button onclick={() => (sheetOpen = false)}>OK</Button>
		</Sheet>
		<Sheet bind:open={sheetHalf} detent="half" label="Pause" title={STR['L-16'].title}>
			<div class="col">
				<Button variant="solid">{STR['L-16'].resume}</Button>
				<Button variant="ghost">{STR['L-16'].plan}</Button>
				<Button variant="danger">{STR['L-16'].abandon}</Button>
			</div>
		</Sheet>
	</section>

	<section data-testid="ui-toast">
		<h2>Toast</h2>
		<Button variant="ghost" onclick={showToast}>Afficher (5 s)</Button>
		<div class="toast-box">
			{#key toastKey}
				{#if toastOn}
					<Toast
						contained
						message={fmt(STR['L-08'].text, { set: 3, reps: 12 })}
						onundo={() => (toastOn = false)}
						onexpire={() => (toastOn = false)}
					/>
				{/if}
			{/key}
		</div>
		<div class="toast-box tall" data-testid="ui-toast-posed">
			<Toast
				contained
				variant="posed"
				duration={600000}
				message={fmt(STR['L-08'].text, { set: 2, reps: 12 })}
			/>
		</div>
	</section>

	<section data-testid="ui-banner">
		<h2>Banner</h2>
		<div class="col">
			<Banner>Le coach propose 24 kg pour cette série.</Banner>
			<Banner variant="warning" testid="voice-banner">{STR['L-12']}</Banner>
			<Banner variant="warning">{STR['L-17'].text}</Banner>
		</div>
	</section>

	<section data-testid="ui-mic">
		<h2>MicIndicator</h2>
		<div class="col">
			<MicIndicator state="off" />
			<MicIndicator state="listening" level={0.4} />
			<MicIndicator state="heard" text="… dix · onze · douze" />
			<MicIndicator state="keyword" text={fmt(STR['L-07'], { reps: 12 })} />
			<MicIndicator state="unavailable" text="micro refusé" />
			<div class="row">
				<MicIndicator state="listening" size="sm" />
				<MicIndicator state="off" size="sm" />
				<MicIndicator state="unavailable" size="sm" />
				<MicIndicator state="listening" size="xs" />
				<MicIndicator state="off" size="xs" />
				<MicIndicator state="unavailable" size="xs" />
			</div>
		</div>
	</section>

	<section data-testid="ui-header">
		<h2>SessionHeader · SessionRail</h2>
		<div class="col">
			<SessionHeader
				elapsed={1126}
				done={2}
				total={5}
				current={3}
				voice="listening"
				onpause={() => (paused = !paused)}
				{paused}
			/>
			<SessionHeader elapsed={1891} done={0} total={4} voice="off" voiceAlert posed />
			<SessionHeader
				elapsed={600}
				done={9}
				total={12}
				current={10}
				state="hold"
				voice="listening"
				voiceShown
			/>
			<SessionRail groups={[['done', 'current', 'todo', 'skipped']]} />
		</div>
	</section>

	<section data-testid="ui-coach-value">
		<h2>CoachValue</h2>
		<div class="row">
			<span class="t-h2"><CoachValue onwhy={() => (whyCount += 1)}>× 14</CoachValue></span>
			<span class="t-h2"><CoachValue modified>× 12</CoachValue></span>
		</div>
	</section>

	<section data-testid="ui-exercise-row">
		<h2>ExerciseRow</h2>
		<ExerciseRow
			name="Rowing un bras"
			scheme="3 séries · 10–12"
			value="24 kg"
			muscle="Dos"
			muscleIndex={3}
		/>
		<ExerciseRow
			name={longName}
			scheme="4 séries · 8–12"
			value="22 kg"
			muscle="Pectoraux"
			muscleIndex={1}
		/>
		<ExerciseRow
			name="Squat gobelet"
			scheme="4 séries · 8–12"
			value="24 kg"
			muscle="Cuisses"
			muscleIndex={2}
		/>
	</section>

	<section data-testid="ui-empty">
		<h2>EmptyState · RecordStamp</h2>
		<div class="col">
			<EmptyState
				icon="history"
				title="Aucune séance"
				text="Chaque séance terminée s’ajoute ici."
				actionLabel="Ajouter une séance"
				onaction={() => {}}
			/>
			<div class="row"><RecordStamp animate={false} /></div>
		</div>
	</section>

	<section data-testid="ui-icons">
		<h2>Icônes</h2>
		<div class="icons">
			{#each icons as n (n)}<span class="ic" title={n}><Icon name={n} /></span>{/each}
		</div>
	</section>

	<section data-testid="ui-setlist">
		<h2>SetList</h2>
		<SetList {sets} />
	</section>

	<section data-testid="ui-chart">
		<h2>LineChart</h2>
		<LineChart {points} label="Meilleure série de tractions, de 6 à 10,5 reps en 12 semaines" />
	</section>

	<section data-testid="ui-posture">
		<h2>Posture</h2>
		<div class="posture-demo">
			<Posture posed>
				<div class="pad"><VoiceCounter value={12} state="counting" /></div>
			</Posture>
		</div>
	</section>

	<section data-testid="ui-motion">
		<h2>Mouvement · withTransition</h2>
		<Button
			variant="ghost"
			testid="motion-toggle"
			onclick={() =>
				void withTransition(() => {
					moved = !moved;
				})}
		>
			Déplacer
		</Button>
		<div class="motion-lane">
			<div class="motion-box" class:moved data-testid="motion-box"></div>
		</div>
	</section>

	<section data-testid="ui-e1">
		<h2>Correctif E1</h2>

		<h3 class="e1-h">TextAction · deux tons</h3>
		<div class="e1-row">
			<TextAction label="Passer" testid="e1-ta" onclick={() => {}} />
			<TextAction label="Abandonner" tone="danger" testid="e1-ta-danger" onclick={() => {}} />
			<TextAction label="Voir" align="end" onclick={() => {}} />
		</div>

		<h3 class="e1-h">Liste avec scrollFade</h3>
		<div class="e1-list" use:scrollFade={{ axis: 'y', size: 24 }} data-testid="e1-fade">
			{#each Array.from({ length: 12 }, (_, i) => i + 1) as n (n)}
				<div class="e1-li">
					<span>Exercice {n}</span>
					<TextAction label="Passer" align="end" onclick={() => {}} />
				</div>
			{/each}
		</div>
		<div class="e1-chips" use:scrollFade={{ axis: 'x', size: 24 }}>
			{#each ['30 min', '45 min', '60 min', '75 min', '90 min', '105 min', '120 min'] as d (d)}
				<Chip text selected={e1Chip === d} onclick={() => (e1Chip = d)}>{d}</Chip>
			{/each}
		</div>

		<h3 class="e1-h">FitTitle · trois longueurs (max 40, min 32, 2 lignes)</h3>
		<div class="e1-titles">
			<FitTitle text="Squat" testid="e1-fit-short" />
			<FitTitle text="Rowing un bras haltère" testid="e1-fit-mid" />
			<FitTitle text="Soulevé de terre roumain haltères" testid="e1-fit-long" />
		</div>

		<h3 class="e1-h">Puces · deux états</h3>
		<div class="e1-chips-fixed">
			<Chip text testid="e1-chip-off">Non choisie</Chip>
			<Chip text selected testid="e1-chip-on">Choisie</Chip>
		</div>
		<RirPills value={2} />

		<h3 class="e1-h">Stepper fluid</h3>
		<Stepper label="Charge" bind:value={e1Load} step={2} unit="kg" fluid />
	</section>

	<h2 class="t-h1">Compositions</h2>

	<!-- S04 : série en main -->
	<div class="phone" data-testid="compo-04">
		<SessionHeader elapsed={1126} done={2} total={5} current={3} voice="listening" />
		<div class="scroll">
			<h3 class="t-h1 title">Rowing un bras</h3>
			<div class="t-data dust meta">
				Série 2/3 · 10–12 reps · réserve
				<CoachValue onwhy={() => (whyCount += 1)}>2</CoachValue>
			</div>
			<div class="cue">
				<span class="t-label coach">{fmt(STR['L-21'].tempo, { s: 3 })}</span>
			</div>
			<div class="t-label sec">Charge · par haltère</div>
			<div class="val">
				<Stepper
					label="Charge"
					value={24}
					step={2}
					min={0}
					max={24}
					unit="kg"
					maxHint={fmt(STR['L-19'].text, { load: 24 })}
					hintLink={{ label: STR['L-19'].link, onclick: () => (whyCount += 100) }}
				/>
			</div>
			<div class="t-label sec">Répétitions</div>
			<div class="val">
				<Stepper label="Répétitions" value={12} source="coach" min={1} max={30} onwhy={() => {}} />
			</div>
			<div class="t-small dust recall">Dernière fois · jeudi 24 kg × 11</div>
		</div>
		<div class="dock">
			<div class="dock-row">
				<Button variant="ghost">Régler</Button>
				<Button variant="ghost">Remplacer</Button>
				<div class="more">
					<Button variant="ghost" label="Plus d’actions"><Icon name="more" /></Button>
				</div>
			</div>
			<Button size="xl">
				Série faite
				<Icon name="check" size={30} />
			</Button>
		</div>
	</div>

	<!-- S05 : série posée -->
	<div class="phone posed-bg" data-testid="compo-05">
		<PosedLayout>
			{#snippet header()}
				<SessionHeader elapsed={1891} done={0} total={4} voice="listening" posed />
			{/snippet}
			{#snippet context()}
				<span>Pompes</span><span>2<span class="dust">/4</span></span>
			{/snippet}
			{#snippet main()}
				<HoldToConfirm testid="hold-zone-posed" exclude="[data-no-hold]" label={STR['L-06']}>
					<div class="main-hold">
						<VoiceCounter value={12} state="counting" />
						<RangeGauge value={12} low={10} high={15} posed />
						<div class="adj">
							<button type="button" class="adjb" data-no-hold aria-label="Moins une rep">
								<Icon name="minus" />
							</button>
							<span class="t-data dust">cible 10–15</span>
							<button type="button" class="adjb" data-no-hold aria-label="Plus une rep">
								<Icon name="plus" />
							</button>
						</div>
					</div>
				</HoldToConfirm>
			{/snippet}
			{#snippet footer()}
				<MicIndicator state="heard" text="dix · onze · douze" hint={STR['L-06']} />
			{/snippet}
		</PosedLayout>
	</div>

	<!-- S06 : repos en main -->
	<div class="phone" data-testid="compo-06">
		<SessionHeader elapsed={1233} done={0} total={4} voice="listening" />
		<div class="scroll">
			<div class="fix">
				<span class="t-data grow">Série 3 · <b>12 reps</b></span>
				<button type="button" class="sq" aria-label="Moins une"><Icon name="minus" /></button>
				<button type="button" class="sq" aria-label="Plus une"><Icon name="plus" /></button>
			</div>
			<div class="ring-wrap">
				<RestRing remaining={rest} total={90} note="habituel" posed={false} />
			</div>
			<div class="t-data next-line">Ensuite · série 4 : <b class="coach">× 14</b></div>
			<div class="t-label sec">{STR['L-11'].text} <span class="opt">· {STR['L-11'].opt}</span></div>
			<div class="rir"><RirPills bind:value={rir} label="Réserve" suggested={2} /></div>
			<div class="lrow">
				<span class="t-small grow">Charge · série 4</span>
			</div>
		</div>
		<div class="dock dock-r">
			<Button variant="ghost" onclick={() => (rest = Math.max(0, rest - 15))}>−15 s</Button>
			<Button variant="ghost" onclick={() => (rest += 30)}>+30 s</Button>
			<div class="skip"><Button variant="solid">Passer</Button></div>
		</div>
	</div>

	<!-- S07 : isométrique posé -->
	<div class="phone posed-bg" data-testid="compo-07">
		<PosedLayout>
			{#snippet header()}
				<SessionHeader elapsed={2272} done={1} total={4} current={2} voice="keyword" posed />
			{/snippet}
			{#snippet context()}
				<span>Gainage</span><span>1<span class="dust">/3</span></span>
			{/snippet}
			{#snippet main()}
				<HoldTimer elapsed={38} target={45} previous="0:41 · 0:44 · 0:39" />
			{/snippet}
			{#snippet footer()}
				<MicIndicator state="listening" hint="Dis « stop » ou maintiens pour arrêter" />
			{/snippet}
		</PosedLayout>
	</div>

	<!-- S07-posé : repos posé -->
	<div class="phone posed-bg" data-testid="compo-14">
		<PosedLayout>
			{#snippet header()}
				<SessionHeader elapsed={1233} done={0} total={4} voice="listening" posed />
			{/snippet}
			{#snippet context()}
				<span>Pompes</span><span>3<span class="dust">/4</span></span>
			{/snippet}
			{#snippet main()}
				<RestRing remaining={rest} total={90} note="habituel" posed />
				<div class="t-small coach next-posed">{fmt(STR['L-09'], { reps: 12 })}</div>
			{/snippet}
			{#snippet footer()}
				<MicIndicator state="listening" hint={STR['L-10']} />
			{/snippet}
		</PosedLayout>
	</div>
</main>

<style>
	.v1-col {
		display: flex;
		height: 180px;
	}
	.v1-hg {
		position: relative;
		height: 160px;
		margin-top: var(--s-4);
		border: var(--b-1) solid var(--line);
		display: grid;
		place-items: center;
	}
	.v1-hg-t {
		position: relative;
		font: var(--t-h2);
	}
	.v4-stack {
		display: flex;
		flex-direction: column;
		margin: 0 calc(var(--pad) * -1) var(--s-5);
	}
	.v4-stack > :global(*) {
		border-bottom: var(--b-1) solid var(--line);
	}
	.v4-pad {
		display: flex;
		padding: var(--s-4) var(--pad);
	}
	.v4-ghosts {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: var(--s-5);
	}
	.v4-giant {
		font: var(--t-giant);
		font-size: min(240px, 50cqi);
	}
	.v4-badges {
		align-items: center;
		margin-bottom: var(--s-3);
	}
	.v4-celebrate {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--s-5);
		padding: var(--s-5) 0;
	}
	.v4-stamp {
		display: inline-block;
		padding: var(--s-2) var(--s-3);
		border: var(--b-2) solid var(--ok);
		color: var(--ok);
		font: var(--t-h2);
		text-transform: uppercase;
	}
	.v4-stamp.record {
		border-color: var(--pr);
		color: var(--pr);
	}
	.page {
		padding: var(--pad);
		max-width: 430px;
		margin: 0 auto;
		overflow-x: clip;
	}
	h2 {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
		margin-bottom: var(--s-3);
	}
	section {
		margin-bottom: var(--s-6);
	}
	.t-h1 {
		font: var(--t-h1);
		text-transform: uppercase;
	}
	.t-h2 {
		font: var(--t-h2);
		text-transform: uppercase;
	}
	.t-label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	.t-data {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
	}
	.t-small {
		font: var(--t-small);
	}
	.dust {
		color: var(--dust);
	}
	.coach {
		color: var(--coach);
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
	}
	.row {
		display: flex;
		gap: var(--s-3);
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
		font: var(--t-label);
		color: var(--dust);
	}
	.toast-box {
		position: relative;
		height: 80px;
		margin-top: var(--s-3);
	}
	.toast-box.tall {
		height: var(--btn-xl);
	}
	.toast-box :global(.toast) {
		bottom: var(--s-3);
	}
	.toast-box.tall :global(.toast) {
		bottom: 0;
	}
	.sheet-p {
		margin-bottom: var(--s-4);
	}
	.posture-demo {
		background: var(--posed);
		height: 200px;
		display: flex;
	}
	.pad {
		margin: auto;
	}
	.zone {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 120px;
		padding: var(--s-4);
		border: 2px dashed var(--line);
		border-radius: var(--r-2);
		font: var(--t-small);
	}
	.nohold {
		width: var(--hit-min);
		height: var(--hit-min);
		background: var(--slab-2);
		border-radius: var(--r-2);
	}
	.icons {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: var(--s-3);
	}
	.ic {
		display: grid;
		place-items: center;
		height: var(--hit-session);
		border: 1px solid var(--line);
		border-radius: var(--r-1);
	}
	.motion-lane {
		margin-top: var(--s-3);
		height: var(--s-8);
		background: var(--slab);
		position: relative;
	}
	.motion-box {
		position: absolute;
		top: var(--s-2);
		left: var(--s-2);
		width: var(--s-7);
		height: var(--s-7);
		background: var(--bone);
		view-transition-name: counter;
	}
	.motion-box.moved {
		left: auto;
		right: var(--s-2);
	}

	/* Frames (mockups v3 .phone: 390 x 844, 24 px simulated safe area) */
	.phone {
		position: relative;
		width: 390px;
		height: 844px;
		margin: 0 calc(-1 * var(--pad)) var(--s-6);
		background: var(--floor);
		overflow: hidden;
		display: flex;
		flex-direction: column;
		padding-top: var(--s-5);
	}
	.posed-bg {
		background: var(--posed);
	}
	.scroll {
		flex: 1;
		min-height: 0;
		overflow: hidden;
		padding: 0 var(--pad) var(--s-3);
	}
	.dock {
		flex: none;
		padding: var(--s-3) var(--pad) var(--s-5);
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.dock-row {
		display: flex;
		gap: var(--s-2);
	}
	.dock-row > :global(*) {
		flex: 1;
	}
	.dock-row > .more {
		flex: none;
		width: var(--stepper);
	}
	.dock-r {
		flex-direction: row;
	}
	.dock-r > :global(*) {
		flex: 1;
	}
	.dock-r > .skip {
		flex: 1.4;
	}
	.sec {
		margin-top: var(--s-5);
	}
	.opt {
		text-transform: none;
	}
	.title {
		margin-top: var(--s-3);
	}
	.meta {
		margin-top: var(--s-2);
		display: flex;
		align-items: center;
		gap: var(--s-1);
	}
	.cue {
		margin-top: var(--s-3);
	}
	.val {
		margin-top: var(--s-2);
	}
	.recall {
		text-align: center;
		margin-top: var(--s-3);
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.fix {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		margin-top: var(--s-3);
	}
	.sq {
		width: 48px;
		height: 48px;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r-2);
	}
	.ring-wrap {
		width: 240px;
		margin: var(--s-4) auto 0;
	}
	.next-line {
		text-align: center;
		margin-top: var(--s-3);
	}
	.rir {
		margin-top: var(--s-2);
	}
	.lrow {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		margin-top: var(--s-4);
		min-height: var(--hit-session);
		border-top: 1px solid var(--line);
	}
	.main-hold {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
	}
	.adj {
		display: flex;
		align-items: center;
		gap: var(--s-4);
		margin-top: var(--s-4);
	}
	.adjb {
		width: 48px;
		height: 48px;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r-2);
	}
	.e1-h {
		margin: var(--gap-out) 0 var(--gap-in);
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	.e1-row {
		display: flex;
		gap: var(--s-4);
		flex-wrap: wrap;
	}
	.e1-list {
		max-height: 168px;
		overflow-y: auto;
	}
	.e1-li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: var(--hit-min);
		border-bottom: 1px solid var(--line);
	}
	.e1-chips {
		display: flex;
		gap: var(--s-2);
		margin-top: var(--gap-in);
		overflow-x: auto;
	}
	.e1-chips :global(.chip) {
		flex: none;
	}
	.e1-titles {
		display: grid;
		gap: var(--gap-in);
		font-size: 40px;
	}
	.e1-chips-fixed {
		display: flex;
		gap: var(--s-2);
		margin-bottom: var(--gap-in);
	}
	.next-posed {
		margin-top: var(--s-5);
	}
</style>
