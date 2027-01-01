// Writes the bonus-word effects to assets/sounds: `npm run sounds`. They are plain
// synthesised tones, so they can be tuned here and need no licence.
const fs = require('fs');
const path = require('path');

const RATE = 22050;

/** One note: a sine with overtones that dies away. `glide` bends the pitch down or up over it. */
const note = ({ at, hz, seconds, volume, decay, partials = [1], glide = 1 }) => ({ at, hz, seconds, volume, decay, partials, glide });

const SOUNDS = {
  // Glassy two-note rise: inharmonic overtones ring like struck glass.
  gem_rise: [
    note({ at: 0, hz: 1175, seconds: 0.22, volume: 0.32, decay: 14, partials: [1, 0, 0.35, 0, 0.18] }),
    note({ at: 0.09, hz: 1760, seconds: 0.34, volume: 0.32, decay: 11, partials: [1, 0, 0.3, 0, 0.12] }),
  ],
  gem_tink: [note({ at: 0, hz: 2637, seconds: 0.16, volume: 0.26, decay: 28, partials: [1, 0.25] })],
  pop: [note({ at: 0, hz: 520, seconds: 0.09, volume: 0.35, decay: 38, glide: 1.8 })],
  tock: [note({ at: 0, hz: 220, seconds: 0.12, volume: 0.4, decay: 30, partials: [1, 0.2], glide: 0.75 })],
};

function render(notes) {
  const samples = new Float64Array(Math.ceil(Math.max(...notes.map((n) => n.at + n.seconds)) * RATE));
  for (const n of notes) {
    const start = Math.floor(n.at * RATE);
    const length = Math.floor(n.seconds * RATE);
    let phase = 0;
    for (let i = 0; i < length && start + i < samples.length; i++) {
      const t = i / RATE;
      phase += (2 * Math.PI * n.hz * n.glide ** (i / length)) / RATE;
      // Short ramps at both ends, so nothing clicks.
      const envelope = Math.min(1, t / 0.004) * Math.min(1, (n.seconds - t) / 0.01) * Math.exp(-n.decay * t);
      const tone = n.partials.reduce((sum, level, k) => sum + level * Math.sin(phase * (k + 1)), 0);
      samples[start + i] += n.volume * envelope * tone;
    }
  }
  return samples;
}

/** 16-bit mono WAV. */
function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

for (const [name, notes] of Object.entries(SOUNDS)) {
  fs.writeFileSync(path.join(__dirname, '..', 'assets', 'sounds', `${name}.wav`), wav(render(notes)));
}
