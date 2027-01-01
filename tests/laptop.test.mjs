import assert from 'node:assert/strict';
import test from 'node:test';
import {
	keys,
	keyTravel,
	linesFor,
	project,
	shell,
	terminalCommand,
} from '../src/components/lab/laptop.ts';
test('78 individual keys fit inside the keyboard tray', () => {
	assert.equal(new Set(keys.map((k) => k.code)).size, 78);
	for (const [i, k] of keys.entries()) {
		assert.ok(k.x >= 25 && k.x + k.w <= 455 && k.y + k.h <= 192);
		const prev = keys[i - 1];
		if (prev?.y === k.y) assert.ok(prev.x + prev.w < k.x);
	}
});
test('deck and screen remain in frame and share the hinge axis', () => {
	for (let yaw = -54; yaw <= 54; yaw += 3) {
		for (let angle = 0; angle <= 115; angle += 5) {
			const { deck, lid, front, down } = project(yaw, angle);
			if (angle === 0) assert.equal(front, false);
			if (angle >= 90) assert.equal(front, true);
			assert.ok(Math.abs(lid[4] + 312 * lid[2] - deck[4]) < 0.001);
			assert.ok(Math.abs(lid[5] + 312 * lid[3] - deck[5]) <= 5.001);
			for (const [a, b, c, d, e, f] of [deck, lid]) {
				for (const x of [0, 480])
					for (const y of [0, 312]) {
						const px = x * a + y * c + e,
							py = x * b + y * d + f;
						assert.ok(px >= 0 && px <= 680 && py >= 0 && py <= 634);
					}
			}
			assert.doesNotMatch(shell(480, 312, 20, ...down), /NaN|Infinity/);
		}
	}
});
test('display wraps and keeps the last six lines', () => {
	assert.deepEqual(linesFor('ğ'.repeat(26) + 'ü'), ['ğ'.repeat(26), 'ü']);
	assert.deepEqual(linesFor('0\n1\n2\n3\n4\n5\n6'), ['1', '2', '3', '4', '5', '6']);
	assert.deepEqual(linesFor(''), ['']);
});

test('keys bottom out quickly and settle after a small rebound across refresh rates', () => {
	for (const hz of [30, 60, 90, 120, 144]) {
		let state = { depth: 0, velocity: 0 };
		const dt = 1000 / hz;
		for (let t = 0; t < 80; t += dt) state = keyTravel(state.depth, state.velocity, 0.96, dt);
		assert.ok(state.depth > 0.93 && state.depth <= 1);
		let minimum = state.depth;
		for (let t = 0; t < 350; t += dt) {
			state = keyTravel(state.depth, state.velocity, 0, dt);
			minimum = Math.min(minimum, state.depth);
		}
		assert.ok(minimum < 0 && minimum > -0.05);
		assert.deepEqual(state, { depth: 0, velocity: 0 });
	}
});

test('terminal offers hints and recognizes only complete demo commands', () => {
	for (const input of ['', '?', 'help']) assert.equal(terminalCommand(input), 'help');
	for (const input of ['git log', 'npm run dev', '404', 'clear'])
		assert.equal(terminalCommand(input), input);
	assert.equal(terminalCommand('  Git   LOG '), 'git log');
	assert.equal(terminalCommand('Hello, World!'), 'npm run dev');
	for (const word of ['gece', 'kar', 'ufo', '404 page', 'npm run dev && exit', 'git log -p'])
		assert.equal(terminalCommand(word), undefined);
});
