const rows = [
	'Esc:1.3 F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Power:1.3',
	'Backquote 1 2 3 4 5 6 7 8 9 0 Minus Equal Backspace:2',
	'Tab:1.5 Q W E R T Y U I O P BracketLeft BracketRight Backslash:1.5',
	'CapsLock:1.8 A S D F G H J K L Semicolon Quote Enter:2.2',
	'ShiftLeft:2.3 Z X C V B N M Comma Period Slash ShiftRight:2.7',
	'Fn ControlLeft AltLeft MetaLeft:1.3 Space:5.4 MetaRight:1.3 AltRight ArrowLeft ArrowUp ArrowDown ArrowRight',
];
const symbols: Record<string, string> = {
	Backquote: '`',
	Minus: '-',
	Equal: '=',
	BracketLeft: '[',
	BracketRight: ']',
	Backslash: '\\',
	Semicolon: ';',
	Quote: "'",
	Comma: ',',
	Period: '.',
	Slash: '/',
	Backspace: '⌫',
	Tab: '⇥',
	Enter: '↵',
	CapsLock: '⇪',
	ShiftLeft: '⇧',
	ShiftRight: '⇧',
	ControlLeft: '⌃',
	AltLeft: '⌥',
	AltRight: '⌥',
	MetaLeft: '⌘',
	MetaRight: '⌘',
	ArrowLeft: '←',
	ArrowUp: '↑',
	ArrowDown: '↓',
	ArrowRight: '→',
	Power: '⏻',
	Space: '',
	Fn: 'fn',
	Esc: 'esc',
};
export const keys = rows.flatMap((row, r) => {
	const parts = row.split(' ').map((token) => {
		const [key, units = '1'] = token.split(':', 2);
		return { key, units: Number(units) };
	});
	const step = 424 / parts.reduce((sum, p) => sum + p.units, 0);
	let left = 28;
	return parts.map(({ key, units }) => {
		const x = left + 1.65,
			w = units * step - 3.3;
		left += units * step;
		const code =
			key === 'Esc'
				? 'Escape'
				: key.length > 1
					? key
					: (Number.isNaN(Number(key)) ? 'Key' : 'Digit') + key;
		return {
			code,
			label: symbols[key] ?? key,
			x,
			w,
			y: r === 0 ? 25 : 47 + (r - 1) * 29,
			h: r === 0 ? 17 : 25,
		};
	});
});
export function project(yaw: number, open: number) {
	const a = (yaw * Math.PI) / 180,
		b = (open * Math.PI) / 180;
	const s = Math.sin(a),
		c = Math.cos(a),
		pitch = 0.48,
		rise = Math.sqrt(1 - pitch * pitch);
	const u = Math.sin(b),
		v = Math.cos(b);
	const dx = -s * v,
		dy = c * pitch * v - rise * u;
	const originX = 340 - 240 * c + s * (156 + 156 * Math.min(0, v));
	const originY = 314 - 240 * s * pitch - (312 * c * pitch + 312 * Math.min(0, dy)) / 2;
	const deck = [c, s * pitch, -s, c * pitch, originX, originY];
	const lid = [
		c,
		s * pitch,
		-dx,
		-dy,
		originX + 312 * dx,
		originY + 312 * dy - 1 - 4 * Math.max(0, v),
	];
	const isFront = c * -dy + dx * s * pitch > 0;
	return {
		deck,
		lid,
		front: isFront,
		side: [s * u * 9, (-c * pitch * u - rise * v) * 9],
		down: [s / pitch, c / pitch],
	};
}
export function matrix(m: number[]) {
	return 'matrix(' + m.join(' ') + ')';
}
// Trace the silhouette of a rounded plate along its extrusion vector.
export function shell(w: number, h: number, r: number, dx: number, dy: number) {
	const path: string[] = [];
	for (let i = 0; i < 4; i++) {
		const x = i === 1 || i === 2 ? w - r : r,
			y = i >= 2 ? h - r : r;
		for (let j = 0; j <= 8; j++) {
			const angle = ((i - 2 + j / 8) * Math.PI) / 2;
			const cs = Math.cos(angle),
				sn = Math.sin(angle);
			const isFar = cs * dx + sn * dy > 0;
			path.push(
				(x + cs * r + (isFar ? dx : 0)).toFixed(2) +
					',' +
					(y + sn * r + (isFar ? dy : 0)).toFixed(2),
			);
		}
	}
	return 'M' + path.join('L') + 'Z';
}
export function linesFor(text: string) {
	const lines = [''];
	for (const char of text) {
		if (char === '\n' || lines.at(-1)!.length >= 26) lines.push('');
		if (char !== '\n') lines[lines.length - 1] += char;
	}
	return lines.slice(-6);
}

// Solve a damped spring over one frame, with a firmer downstroke than release.
export function keyTravel(depth: number, velocity: number, target: number, dt: number) {
	const isContact = target > 0.8;
	const damping = isContact ? 0.078 : 0.026;
	const frequency = isContact ? 0.042 : 0.024;
	const offset = depth - target;
	const decay = Math.exp(-damping * dt);
	const sine = Math.sin(frequency * dt) / frequency;
	const cosine = Math.cos(frequency * dt);
	const next = target + decay * (offset * cosine + (velocity + damping * offset) * sine);
	const speed =
		decay *
		(velocity * cosine - (damping * velocity + (damping ** 2 + frequency ** 2) * offset) * sine);
	return Math.abs(next - target) < 0.002 && Math.abs(speed) < 0.0001
		? { depth: target, velocity: 0 }
		: { depth: next, velocity: speed };
}

export const commands = ['npm run dev', 'git log', '404'] as const;
export function terminalCommand(input: string) {
	const line = input.trim().toLowerCase().replaceAll(/\s+/g, ' ');
	if (!line || line === 'help' || line === '?') return 'help';
	if (line === 'hello world' || line === 'hello, world!') return 'npm run dev';
	return line === 'clear' ? 'clear' : commands.find((command) => command === line);
}
