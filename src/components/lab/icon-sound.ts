import switchUrl from './switch.wav?inline';

export function iconSound() {
	let audio: AudioContext | undefined;
	let sample: Promise<AudioBuffer> | undefined;
	function unlock() {
		if (typeof AudioContext === 'undefined') return;
		audio ??= new AudioContext();
		if (audio.state === 'suspended') void audio.resume().catch(() => {});
	}
	async function play() {
		try {
			unlock();
			const context = audio;
			if (!context) return;
			if (!sample) {
				const bytes = Uint8Array.from(atob(switchUrl.split(',', 2)[1]), (c) => c.codePointAt(0)!);
				sample = context.decodeAudioData(bytes.buffer);
			}
			const buffer = await sample;
			if (audio !== context) return;
			// Use only the downstroke. Every interaction has the same pitch and level.
			const source = context.createBufferSource();
			source.buffer = buffer;
			const gain = context.createGain();
			const now = context.currentTime;
			gain.gain.setValueAtTime(0.46, now);
			gain.gain.setValueAtTime(0.46, now + 0.042);
			gain.gain.linearRampToValueAtTime(0, now + 0.063);
			source.connect(gain).connect(context.destination);
			source.start(now, 0, 0.064);
		} catch {
			// A blocked audio context must not interrupt dragging.
		}
	}
	function dispose() {
		void audio?.close().catch(() => {});
		audio = undefined;
		sample = undefined;
	}
	return { unlock, play, dispose };
}
