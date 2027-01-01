<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion, Spring } from 'svelte/motion';
	import { iconSound } from './icon-sound';
	import {
		commands,
		keys,
		keyTravel,
		linesFor,
		matrix,
		project,
		shell,
		terminalCommand,
	} from './laptop';
	let {
		locale,
		autoplay = false,
		label,
		soundLabel,
	}: { locale: 'tr' | 'en'; autoplay?: boolean; label?: string; soundLabel?: string } = $props();
	const yaw = new Spring(38, { stiffness: 0.17, damping: 0.74 });
	const angle = new Spring(104, { stiffness: 0.14, damping: 0.72 });
	const geom = $derived(project(yaw.current, Math.max(0, angle.current)));
	const deck = $derived(matrix(geom.deck));
	const lid = $derived(matrix(geom.lid));
	const back = $derived('translate(' + geom.side.join(' ') + ') ' + lid);
	const surface = $derived(shell(480, 312, 20, geom.down[0] * 14, geom.down[1] * 14));
	const sound = iconSound();
	const id = $props.id();
	const skyline = [
		[0, 135],
		[22, 130],
		[66, 108],
		[94, 122],
		[132, 92],
		[146, 100],
		[190, 78],
		[230, 108],
		[256, 102],
		[279, 118],
		[315, 101],
		[371, 127],
		[420, 92],
		[480, 105],
	];
	function ridge(points: number[][]) {
		let d = 'M0 192';
		for (let i = 1; i < points.length; i++) {
			const [x, y] = points[i - 1],
				[x2, y2] = points[i];
			for (let j = x; j < x2; j += 4)
				d += 'H' + j + 'V' + 4 * Math.round((y + ((y2 - y) * (j - x)) / (x2 - x)) / 4);
		}
		return d + 'V192Z';
	}
	let stage: HTMLDivElement;
	let muted = $state(false);
	let message = $state('');
	let scene = $state<ReturnType<typeof terminalCommand>>();
	const lines = $derived(linesFor(message));
	let isCaps = false,
		isShift = false;
	let drag:
		| { id: number; x: number; y: number; start: number; lid: boolean; moved: boolean }
		| undefined;
	let hover = -1;
	const held: string[] = [];
	const lift = 6.8;
	let pressed: { id: number; index: number } | undefined;
	const pulses = keys.map(() => ({ depth: 0, velocity: 0, until: 0, glow: 0, echo: -Infinity }));
	let nodes: SVGGElement[] = [];
	let frame = 0,
		previous = 0;
	let isVisible = false;
	let lastAction = -Infinity;
	let nextIdle = 0,
		sequence = 0;
	const demo = 'KeyH KeyE KeyL KeyL KeyO Space KeyL KeyA KeyB Enter'.split(' ');
	let timer: ReturnType<typeof setTimeout>;
	function wake() {
		if (isVisible && !frame) frame = requestAnimationFrame(draw);
	}
	function strike(index: number, hasRipple = true) {
		const key = keys[index];
		if (!key) return;
		const now = performance.now();
		pulses[index].until = now + 82;
		if (hasRipple && !prefersReducedMotion.current) {
			for (const [i, other] of keys.entries()) {
				if (i === index) continue;
				const distance = Math.hypot(other.x + other.w / 2 - key.x - key.w / 2, other.y - key.y);
				if (distance < 94) pulses[i].echo = now + distance * 1.65;
			}
		}
		wake();
	}
	function draw(now: number) {
		frame = 0;
		const dt = now - previous > 50 ? 1000 / 60 : now - previous;
		previous = now;
		const reduced = prefersReducedMotion.current;
		const isIdle =
			!reduced &&
			!message &&
			!scene &&
			!pressed &&
			!drag &&
			hover < 0 &&
			held.length === 0 &&
			angle.target > 60;
		if (isIdle && now > nextIdle && now > lastAction + 4500) {
			const code = demo[sequence++ % demo.length];
			strike(
				keys.findIndex((k) => k.code === code),
				code === 'Enter' || code === 'Space',
			);
			nextIdle = now + (code === 'Enter' ? 1400 : 180 + Math.sin(sequence * 3.7) * 42);
		}
		let isMoving = false;
		for (const [i, k] of keys.entries()) {
			const state = pulses[i];
			const age = now - state.echo;
			const glow = !reduced && age > 0 && age < 185 ? Math.sin((Math.PI * age) / 185) ** 2 : 0;
			if (state.glow !== glow) {
				nodes[i].style.setProperty('--glow', glow.toFixed(3));
				state.glow = glow;
			}
			const echo =
				!reduced && age > 0 && age < 100 && now > state.until
					? 0.14 * Math.sin((Math.PI * age) / 100)
					: 0;
			const isActive = held.includes(k.code) || pressed?.index === i || state.until > now;
			const target = isActive ? 0.96 : Math.max(echo, hover === i ? 0.13 : 0);
			if (state.until > now || age < 185) isMoving = true;
			if (state.depth === target && state.velocity === 0) continue;
			const next = reduced
				? { depth: target, velocity: 0 }
				: keyTravel(state.depth, state.velocity, target, dt);
			nodes[i].style.setProperty('--press', next.depth.toFixed(3));
			state.depth = next.depth;
			state.velocity = next.velocity;
			if (next.depth !== target || next.velocity !== 0) isMoving = true;
		}
		if (isMoving) wake();
		else if (isIdle) {
			clearTimeout(timer);
			timer = setTimeout(wake, Math.max(25, Math.max(nextIdle, lastAction + 4500) - now + 5));
		}
	}
	function tilt(s: Spring<number>, target: number) {
		void s.set(target, { instant: prefersReducedMotion.current });
	}
	function toggle() {
		tilt(angle, angle.target > 45 ? 0 : 104);
		hover = -1;
		wake();
	}
	function type(code: string, letter?: string) {
		lastAction = performance.now();
		const index = keys.findIndex((k) => k.code === code);
		if (code === 'Power') {
			toggle();
			return;
		}
		if (code.startsWith('Arrow')) {
			if (code === 'ArrowUp' || code === 'ArrowDown') tilt(angle, code === 'ArrowUp' ? 104 : 0);
			else tilt(yaw, Math.max(-54, Math.min(54, yaw.target + (code === 'ArrowLeft' ? -6 : 6))));
		} else if (angle.target < 45) tilt(angle, 104);
		if (index !== -1) {
			strike(index);
			if (!muted) sound.play();
		}
		if (code === 'Enter') {
			const secret = terminalCommand(message.split('\n').at(-1) ?? '');
			if (secret) {
				scene = secret === 'clear' ? undefined : secret;
				message = '';
				isShift = false;
				return;
			}
		}
		switch (code) {
			case 'Escape': {
				scene = undefined;
				message = '';
				break;
			}
			case 'Backspace': {
				scene = undefined;
				message = [...message].slice(0, -1).join('');
				break;
			}
			case 'CapsLock': {
				isCaps = !isCaps;
				break;
			}
			default: {
				if (code.startsWith('Shift')) isShift = !isShift;
				else {
					const raw = keys[index]?.label ?? '';
					const printable =
						letter ??
						(raw.length === 1 && !code.startsWith('Arrow') && !/^(Alt|Meta|Control)/.test(code)
							? raw
							: '');
					const char =
						code === 'Enter' ? '\n' : code === 'Space' ? ' ' : code === 'Tab' ? '  ' : printable;
					if (char) {
						scene = undefined;
						message = (message + (letter || isCaps !== isShift ? char : char.toLowerCase())).slice(
							-320,
						);
						isShift = false;
					}
				}
			}
		}
		wake();
	}
	function keydown(e: KeyboardEvent) {
		if (autoplay || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.key === 'Tab') return;
		if (keys.every((k) => k.code !== e.code) && e.key.length !== 1) return;
		if (!e.code.startsWith('F') || e.code.length === 1) e.preventDefault();
		if (!held.includes(e.code)) held.push(e.code);
		if (e.repeat && e.code !== 'Backspace') return;
		if (e.code.startsWith('Shift') || e.code === 'CapsLock') wake();
		else type(e.code, e.key.length === 1 ? e.key : undefined);
	}
	function targetIndex(e: PointerEvent) {
		const value = (e.target as Element).closest<SVGElement>('[data-key]')?.dataset.key;
		return value == undefined ? -1 : Number(value);
	}
	function down(e: PointerEvent) {
		if (autoplay || e.button !== 0 || !e.isPrimary) return;
		stage.focus({ preventScroll: true });
		lastAction = performance.now();
		const command = (e.target as Element).closest<SVGElement>('[data-command]')?.dataset.command;
		if (command) {
			message = command;
			type('Enter');
			return;
		}
		const index = targetIndex(e);
		if (index >= 0) {
			pressed = { id: e.pointerId, index };
			stage.setPointerCapture(e.pointerId);
			type(keys[index].code);
			return;
		}
		const isLid = !!(e.target as Element).closest('[data-lid]');
		if (!isLid && !(e.target as Element).closest('[data-base]')) return;
		stage.setPointerCapture(e.pointerId);
		hover = -1;
		drag = {
			id: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			start: isLid ? angle.current : yaw.current,
			lid: isLid,
			moved: false,
		};
	}
	function move(e: PointerEvent) {
		if (pressed?.id === e.pointerId) return;
		if (drag && drag.id === e.pointerId) {
			const delta = drag.lid ? drag.y - e.clientY : e.clientX - drag.x;
			if (!drag.moved && Math.abs(delta) < 4) return;
			drag.moved = true;
			const v = drag.start + (delta * 205) / stage.clientWidth;
			if (drag.lid) tilt(angle, Math.min(115, Math.max(0, v)));
			else tilt(yaw, Math.min(54, Math.max(-54, v)));
		} else if (e.pointerType !== 'touch') {
			const index = targetIndex(e);
			if (index !== hover) {
				hover = index;
				wake();
			}
		}
	}
	function end(e: PointerEvent) {
		if (pressed?.id === e.pointerId) {
			pressed = undefined;
			hover = -1;
			wake();
			return;
		}
		if (!drag || drag.id !== e.pointerId) return;
		if (e.type === 'pointerup') {
			if (!drag.moved && drag.lid) toggle();
			if (!drag.moved && !drag.lid) tilt(yaw, 38);
			if (drag.moved && drag.lid && angle.target < 45) tilt(angle, 0);
		}
		drag = undefined;
		wake();
	}
	function clear() {
		held.length = 0;
		pressed = undefined;
		drag = undefined;
		hover = -1;
		wake();
	}
	onMount(() => {
		nodes = [...stage.querySelectorAll<SVGGElement>('[data-key]')];
		const observer = new IntersectionObserver(([entry]) => {
			isVisible = entry.isIntersecting;
			if (isVisible) wake();
			else {
				cancelAnimationFrame(frame);
				frame = 0;
				clearTimeout(timer);
			}
		});
		observer.observe(stage);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			clearTimeout(timer);
			sound.dispose();
		};
	});
</script>

<svelte:window onblur={clear} />
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (The application receives keyboard input only when focused.) -->
<div
	class="machine"
	class:preview={autoplay}
	role="application"
	aria-label={label ?? (locale === 'tr' ? 'Dizüstü bilgisayar' : 'Laptop')}
	tabindex={autoplay ? -1 : 0}
	bind:this={stage}
	onkeydown={keydown}
	onkeyup={(e) => {
		const index = held.indexOf(e.code);
		if (index !== -1) held.splice(index, 1);
		wake();
	}}
	onblur={clear}
	onpointerdown={down}
	onpointermove={move}
	onpointerup={end}
	onpointercancel={end}
	onlostpointercapture={end}
	onpointerleave={() => {
		hover = -1;
		wake();
	}}
>
	<svg
		viewBox="0 0 680 634"
		aria-hidden="true"
		class="model"
		stroke-linejoin="round"
		stroke-linecap="round"
	>
		<defs>
			<clipPath id={id + 'screen'}><rect x="16" y="17" width="448" height="274" rx="10" /></clipPath
			>
			<pattern id={id + 'mesh'} width="4" height="4" patternUnits="userSpaceOnUse"
				><circle cx="2" cy="2" r=".85" fill="var(--fine)" /></pattern
			>
		</defs>
		<g transform={deck} data-base="" class="cursor-grab">
			<path d={surface} class="edge" />
			<rect width="480" height="312" rx="20" class="face" />
			<rect x="157" y="204" width="166" height="94" rx="8" class="detail" />
			<path d="M199 311h82l-5 5h-72z" class="detail" />
			{#each [9, 458] as x (x)}<rect
					{x}
					y="39"
					width="13"
					height="131"
					rx="4"
					fill={'url(#' + id + 'mesh)'}
					stroke="none"
				/>{/each}
			<rect x="25" y="21" width="430" height="171" rx="9" class="edge" />
			<path d="M50 8H430" class="detail" />
			{#each [54, 363] as x (x)}<rect
					{x}
					y="-7"
					width="63"
					height="18"
					rx="4"
					class="edge"
				/>{/each}
			{#each keys as key, i (key.code)}
				<g
					transform={'translate(' + key.x + ' ' + key.y + ')'}
					data-key={i}
					class="cursor-pointer"
					style:--dx={-geom.down[0] * lift + 'px'}
					style:--dy={-geom.down[1] * lift + 'px'}
				>
					<rect width={key.w} height={key.h} rx="4" class="side" />
					<rect width={key.w} height={key.h} rx="4" class="wall" />
					<g data-cap="">
						<rect width={key.w} height={key.h} rx="4" class="top" />
						{#if !autoplay}
							<text
								x={key.w / 2}
								y={key.h / 2 + 0.6}
								class="legend"
								text-anchor="middle"
								dominant-baseline="middle"
								font-size={key.h === 17 ? 7 : 9}>{key.label}</text
							>
						{/if}
						{#if key.code === 'KeyF' || key.code === 'KeyJ'}<path d="M9 21h7" class="detail" />{/if}
					</g>
					<rect
						x={-1.65 - geom.down[0] * lift}
						y={-2 - geom.down[1] * lift}
						width={key.w + 3.3}
						height={key.h + 4}
						fill="transparent"
						stroke="none"
					/>
				</g>
			{/each}
		</g>
		<g data-lid="" class="cursor-pointer">
			<rect transform={geom.front ? back : lid} width="480" height="312" rx="19" class="edge" />
			<rect transform={geom.front ? lid : back} width="480" height="312" rx="19" class="face" />
			{#if geom.front}
				<g transform={lid}>
					<circle cx="240" cy="8.5" r="2.1" class="edge" />
					<rect x="16" y="17" width="448" height="274" rx="10" class="display" />
					<g clip-path={'url(#' + id + 'screen)'} stroke="none">
						{#if scene}
							<g class="terminal" fill="var(--fg)" font-size="21">
								<text x="40" y="57" fill="var(--sun)">$ {scene}</text>
								{#if scene === 'help'}
									{#each commands as cmd, i (cmd)}
										<g
											class="command-row cursor-pointer"
											data-command={cmd}
											transform={'translate(39 ' + (78 + i * 65) + ')'}
										>
											<rect width="402" height="54" rx="9" />
											<text x="15" y="35" font-size="23">{cmd}</text>
											<text x="359" y="35" fill="var(--line)">↵</text>
										</g>
									{/each}
								{:else}
									<g class="shortcut cursor-pointer" data-command="help">
										<rect x="332" y="24" width="119" height="48" fill="transparent" />
										<text x="350" y="56">help ↵</text>
									</g>
									{#if scene === 'git log'}
										<path
											d="M57 97V242M57 97Q57 121 82 127V210Q82 225 57 241"
											fill="none"
											stroke="var(--line)"
											stroke-width="3"
										/>
										{#each ['merge: it works', 'fix: one last bug', 'fix: one last bug', 'init: just a quick demo'] as line, i (i)}
											<g class="reveal" style:animation-delay={i * 0.14 + 's'}>
												<circle
													cx={i === 1 || i === 2 ? 82 : 57}
													cy={97 + i * 48}
													r="8"
													fill={i === 1 || i === 2 ? 'var(--sun)' : 'var(--fg)'}
												/>
												<text x="110" y={104 + i * 48}>{line}</text>
											</g>
										{/each}
									{:else if scene === 'npm run dev'}
										<rect
											x="55"
											y="158"
											width="370"
											height="5"
											rx="2"
											class="progress"
											fill="var(--sun)"
										/>
										<g class="reveal" style:animation-delay=".84s">
											<rect
												x="41"
												y="77"
												width="398"
												height="184"
												rx="12"
												fill="var(--metal)"
												stroke="var(--fine)"
											/>
											<path d="M41 119H439" stroke="var(--fine)" />
											{#each ['#ee7768', '#e7b55b', '#72bf91'] as tint, i (tint)}<circle
													cx={61 + i * 16}
													cy="98"
													r="5"
													fill={tint}
												/>{/each}
											<text x="143" y="104" font-size="17" fill="var(--line)">localhost:4321</text>
											<text x="240" y="199" text-anchor="middle" font-size="34">Hello, World!</text>
											<path class="caret" d="M382 205h19v4h-19Z" fill="var(--sun)" />
										</g>
									{:else}
										<g text-anchor="middle">
											<text x="240" y="184" font-size="122" font-weight="700">404</text>
											<path d="M90 130H390V141H90Z" fill="var(--sky)" />
											<path
												class="glitch"
												d="M138 130h26v11h-26zM187 130h18v11h-18zM275 130h18v11h-18zM318 130h26v11h-26z"
												fill="var(--sun)"
											/>
											<text x="240" y="236">/motivation not found</text>
										</g>
									{/if}
								{/if}
							</g>
						{:else if message}
							<g class="terminal">
								<text x="41" y="52" font-size="19" fill="var(--sun)">~/lab</text>
								<g class="shortcut cursor-pointer" data-command="help">
									<rect x="332" y="24" width="119" height="48" fill="transparent" />
									<text x="350" y="52" font-size="20">help ↵</text>
								</g>
								{#each lines as line, i (i)}<text
										x="41"
										y={93 + i * 32}
										font-size="24"
										fill="var(--fg)"
										xml:space="preserve">{line}</text
									>{/each}
								<rect
									class="caret"
									x={42 + (lines.at(-1)?.length ?? 0) * 14.45}
									y={74 + (lines.length - 1) * 32}
									width="10"
									height="22"
									fill="var(--sun)"
								/>
							</g>
						{:else}
							<g class="landscape">
								<rect width="480" height="312" fill="var(--sky)" />

								{#each Array.from({ length: 34 }) as _, i (i)}
									<circle
										cx={25 + ((i * 137) % 421)}
										cy={28 + ((i * i * 71) % 78)}
										r={i % 5 === 0 ? 1.65 : 0.82}
										fill="var(--line)"
										opacity={0.3 + (i % 4) * 0.15}
									/>
								{/each}

								<g class="sun" fill="var(--sun)">
									{#each Array.from({ length: 16 }) as _, i (i)}
										{@const half = Math.sqrt(56 ** 2 - (i * 7 - 52.5) ** 2)}
										<rect x={300 - half} y={58 + i * 7} width={2 * half} height={7 - i * 0.28} />
									{/each}
								</g>
								<path d={ridge(skyline)} fill="var(--far)" />
								<path
									d={ridge([
										[0, 115],
										[54, 131],
										[86, 124],
										[168, 158],
										[190, 145],
										[255, 168],
										[321, 149],
										[362, 124],
										[390, 132],
										[477, 91],
									])}
									fill="var(--near)"
								/>
								<rect y="184" width="480" height="110" fill="var(--sky)" />
								<path d="M0 184H480" stroke="var(--fine)" />
								{#each Array.from({ length: 28 }) as _, i (i)}
									<rect
										class="water"
										x={292 + Math.sin(i * 24) * i * 1.35 - (i % 4) * 9}
										y={188 + i * 3.8}
										width={12 + ((i * 17) % 40)}
										height={2}
										fill="var(--sun)"
										opacity={0.85 - i * 0.025}
										style:animation-delay={-i * 0.31 + 's'}
									/>
								{/each}
								<path
									d="M0 164L75 172 128 192 229 210 114 216 174 224 56 236 0 235ZM480 153 414 169 355 196 426 202 385 209 480 224Z"
									fill="var(--near)"
								/>
								<path
									d="M0 210L150 240 212 251 249 269 340 278 392 254 480 241V315H0Z"
									fill="var(--bank)"
								/>
								{#each [23, 41, 54, 72, 90, 99, 112, 139, 153, 162, 194, 369, 391, 411, 428, 438, 457] as x (x)}
									{@const h = 30 + ((x * 13) % 76)}
									<path
										transform={'translate(' +
											x +
											' ' +
											(x < 220 ? 219 + x * 0.2 : 260 + (441 - x) * 0.2) +
											') scale(' +
											h / 90 +
											')'}
										d="M0 -90 -10 -59 -6 -60 -16 -39 -9 -41 -21 -17 -12 -20 -23 0 -3 -3 -3 9 3 9 3 -3 23 0 12 -20 21 -17 9 -41 16 -39 6 -60 10 -59Z"
										fill="var(--bank)"
									/>
								{/each}

								<path
									class="bird"
									d="M104 65q8 0 11 6 2-6 10-6m9-9q5 0 7 4 2-4 7-4"
									stroke="var(--line)"
									stroke-width="2.5"
									fill="none"
								/>
							</g>
						{/if}
					</g>
				</g>
			{:else}
				<g transform={back}
					><path
						d="m225 145 14 14-14 14m19-1h15"
						stroke="var(--fine)"
						stroke-width="3"
						fill="none"
					/></g
				>
			{/if}
		</g>
	</svg>
</div>
{#if !autoplay}
	<button
		type="button"
		class="sound"
		aria-label={soundLabel ?? (locale === 'tr' ? 'Tuş sesleri' : 'Key sounds')}
		aria-pressed={!muted}
		onclick={(event) => {
			if (event.detail) stage.focus({ preventScroll: true });
			muted = !muted;
			if (muted) sound.dispose();
			else sound.play();
		}}
	>
		<svg
			viewBox="0 0 24 24"
			width="20"
			height="20"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="M3 9h4l5-4v14l-5-4H3z" />
			{#if muted}<path d="m16 10 5 5m0-5-5 5" />{:else}<path d="M15 9q3 3 0 6m3-9q6 6 0 12" />{/if}
		</svg>
	</button>
{/if}

<style>
	.machine {
		width: min(100%, 68svh);
		min-width: min(100%, 380px);
		margin: auto;
		color: var(--fg);
		--line: color-mix(in srgb, var(--fg) 62%, var(--bg));
		--fine: color-mix(in srgb, var(--fg) 32%, var(--bg));
		--metal: color-mix(in srgb, var(--fg) 6%, var(--bg));
		--sun: #f69254;
		--sky: color-mix(in srgb, var(--fg) 3%, var(--bg));
		--far: color-mix(in srgb, var(--fg) 14%, var(--bg));
		--near: color-mix(in srgb, var(--fg) 27%, var(--bg));
		--bank: color-mix(in srgb, var(--fg) 54%, var(--bg));
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	.machine:focus {
		outline: none;
	}
	.machine:focus-visible .display {
		stroke: var(--sun);
	}
	.preview {
		width: 96%;
		min-width: 0;
		--bg: var(--surface);
	}
	.model {
		display: block;
		width: 100%;
		overflow: visible;
		stroke: var(--line);
		fill: var(--bg);
		stroke-width: 1.15;
	}
	.model :is(rect, path, circle) {
		vector-effect: non-scaling-stroke;
	}
	.preview .model {
		stroke-width: 0.65;
	}
	.edge,
	.side {
		fill: var(--metal);
	}
	.detail,
	.side,
	.display {
		stroke: var(--fine);
		stroke-width: 0.85;
	}
	.preview :is(.side, .detail, .display) {
		stroke-width: 0.5;
	}
	.detail {
		fill: none;
	}
	.display {
		fill: var(--sky);
	}
	[data-base],
	[data-lid] {
		touch-action: none;
	}
	.wall {
		fill: color-mix(in srgb, var(--fg) 16%, var(--bg));
		stroke: none;
		transform: translate(
			calc(var(--dx) * (1 - var(--press, 0)) * 0.5),
			calc(var(--dy) * (1 - var(--press, 0)) * 0.5)
		);
		pointer-events: none;
	}
	[data-cap] {
		transform: translate(
			calc(var(--dx) * (1 - var(--press, 0))),
			calc(var(--dy) * (1 - var(--press, 0)))
		);
		pointer-events: none;
	}
	.top {
		stroke: color-mix(in srgb, var(--sun) calc(var(--glow, 0) * 47%), var(--line));
		fill: color-mix(
			in srgb,
			var(--sun) clamp(0%, calc((var(--press, 0) - 0.14) * 18%), 15%),
			var(--bg)
		);
		stroke-width: 0.95;
	}
	.preview .top {
		stroke-width: 0.55;
	}
	.legend {
		font-family: ui-monospace, monospace;
		stroke: none;
		fill: var(--line);
	}
	.terminal {
		font-family: ui-monospace, monospace;
	}
	.terminal text {
		white-space: pre;
	}
	.water {
		animation: shimmer 3.1s ease-in-out infinite alternate;
	}
	.bird {
		animation: glide 8s ease-in-out infinite alternate;
	}
	.caret {
		animation: blink 1.1s steps(1) infinite;
	}
	@keyframes shimmer {
		to {
			transform: translateX(13px) scaleX(0.96);
		}
	}
	@keyframes glide {
		to {
			transform: translate(46px, -12px);
		}
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}

	.shortcut text {
		fill: var(--line);
	}
	.shortcut:hover text {
		fill: var(--sun);
	}
	.command-row rect {
		fill: var(--metal);
	}
	.command-row:hover rect {
		fill: var(--far);
	}
	.reveal {
		animation: reveal 0.38s ease-out backwards;
	}
	@keyframes reveal {
		from {
			opacity: 0;
			transform: translateY(7px);
		}
	}
	.glitch {
		animation: glitch 3.4s steps(1) infinite;
	}
	@keyframes glitch {
		0%,
		7%,
		61%,
		66% {
			transform: translateX(0);
		}
		3%,
		63% {
			transform: translateX(-7px);
		}
		5%,
		65% {
			transform: translateX(6px);
		}
	}
	.progress {
		transform-origin: 55px 0;
		animation: build 0.85s ease-in-out both;
	}
	@keyframes build {
		0% {
			transform: scaleX(0.02);
		}
		65% {
			transform: scaleX(0.78);
		}
		90% {
			opacity: 1;
			transform: scaleX(1);
		}
		100% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.progress {
			display: none;
		}
		.terminal *,
		.landscape *,
		.water,
		.bird,
		.caret {
			animation: none;
		}
	}
	.sound {
		position: absolute;
		top: 0.25rem;
		right: 0;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border: 0;
		background: none;
		color: var(--muted);
		border-radius: 50%;
	}
	.sound:hover,
	.sound:focus-visible {
		color: var(--fg);
	}
</style>
