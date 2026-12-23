interface Voice {
  freq: number
  to?: number
  at?: number
  dur: number
  type?: OscillatorType
  gain?: number
}

const sounds = {
  insert: { echo: true, voices: [
    { type: 'sawtooth', freq: 520, to: 1560, dur: 0.07, gain: 0.04 },
    { freq: 659.25, at: 0.05, dur: 0.18, gain: 0.12 },
    { freq: 987.77, at: 0.09, dur: 0.24, gain: 0.08 },
  ] },
  complete: { echo: true, voices: [
    { freq: 783.99, dur: 0.16, gain: 0.12 },
    { freq: 1174.66, at: 0.07, dur: 0.3, gain: 0.1 },
  ] },
  uncheck: { voices: [
    { type: 'triangle', freq: 587.33, to: 440, dur: 0.09, gain: 0.1 },
  ] },
  delete: { voices: [
    { freq: 320, to: 55, dur: 0.22, gain: 0.18 },
    { type: 'triangle', freq: 160, to: 40, at: 0.02, dur: 0.18, gain: 0.08 },
  ] },
  allDone: { echo: true, voices: [659.25, 830.61, 987.77, 1318.51].map((freq, i) => (
    { type: i === 3 ? 'triangle' : 'sine', freq, at: i * 0.07, dur: 0.35, gain: 0.1 }
  )) },
  error: { voices: [
    { type: 'square', freq: 330, to: 247, dur: 0.09, gain: 0.04 },
    { type: 'square', freq: 247, to: 185, at: 0.1, dur: 0.12, gain: 0.04 },
  ] },
} satisfies Record<string, { echo?: boolean, voices: Voice[] }>

let audio: { ctx: AudioContext, dry: AudioNode, wet: AudioNode } | undefined

export function useSupabaseSounds() {
  const enabled = useCookie('supabase-demo-sound', { default: () => true })

  function play(name: keyof typeof sounds) {
    if (!enabled.value || import.meta.server) return
    if (!audio) {
      // Built on first play, which follows a click or key press so browsers allow audio.
      const ctx = new AudioContext()
      const dry = ctx.createBiquadFilter()
      dry.frequency.value = 4000
      dry.connect(ctx.destination)

      const wet = ctx.createDelay()
      const feedback = ctx.createGain()
      wet.delayTime.value = 0.13
      feedback.gain.value = 0.3
      wet.connect(feedback).connect(wet)
      feedback.connect(dry)
      audio = { ctx, dry, wet }
    }

    const { ctx, dry, wet } = audio
    const now = ctx.currentTime
    const { echo, voices }: { echo?: boolean, voices: Voice[] } = sounds[name]

    for (const { freq, to, at = 0, dur, type = 'sine', gain = 0.1 } of voices) {
      const start = now + at
      const osc = ctx.createOscillator()
      const amp = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, start)
      if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur)
      amp.gain.setValueAtTime(0.0001, start)
      amp.gain.linearRampToValueAtTime(gain, start + 0.005)
      amp.gain.exponentialRampToValueAtTime(0.0001, start + dur)
      osc.connect(amp).connect(dry)
      if (echo) amp.connect(wet)
      osc.start(start)
      osc.stop(start + dur + 0.02)
    }
  }

  return { enabled, play }
}
