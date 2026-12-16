/** Every effect is synthesized with the Web Audio API: no audio files. */
export type Sound = 'click' | 'alert' | 'complete'

let ctx: AudioContext | null = null

function tone(
  ac: AudioContext,
  type: OscillatorType,
  from: number,
  to: number,
  delay: number,
  duration: number,
  gain: number,
) {
  const start = ac.currentTime + delay
  const osc = ac.createOscillator()
  const amp = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + duration)
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(amp).connect(ac.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

export function playSound(sound: Sound) {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const ac = ctx
    if (sound === 'click') {
      tone(ac, 'triangle', 880, 660, 0, 0.06, 0.05)
    } else if (sound === 'alert') {
      for (let i = 0; i < 2; i++) {
        tone(ac, 'sine', 620, 930, i * 0.44, 0.22, 0.06)
        tone(ac, 'sine', 930, 620, i * 0.44 + 0.22, 0.22, 0.06)
      }
    } else {
      const chord = [220, 277.18, 329.63, 440]
      chord.forEach((f, i) => tone(ac, 'sawtooth', f, f, i * 0.07, 1.5, 0.035))
      tone(ac, 'sine', 110, 55, 0, 0.9, 0.16)
      tone(ac, 'triangle', 880, 1318.5, 0.36, 0.9, 0.04)
    }
  } catch {
    // Sound is decoration: an unavailable audio device must not break an action.
  }
}
