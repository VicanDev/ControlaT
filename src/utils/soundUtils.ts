// Simple sound utility for micro-interactions

// Base64 encoded short sounds to avoid external requests
// Better approach: Use Web Audio API for synthetic sounds (lighter, no assets needed)

export const playSound = (type: 'success' | 'pop' | 'error') => {
    try {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext
        if (!AudioContext) return

        const ctx = new AudioContext()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()

        osc.connect(gain)
        gain.connect(ctx.destination)

        const now = ctx.currentTime

        if (type === 'success') {
            // Nice ascending major chord
            osc.frequency.setValueAtTime(523.25, now) // C5
            osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.1) // E5

            gain.gain.setValueAtTime(0.1, now)
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4)

            osc.start(now)
            osc.stop(now + 0.4)
        } else if (type === 'pop') {
            // Short tick
            osc.frequency.setValueAtTime(800, now)
            osc.frequency.exponentialRampToValueAtTime(1200, now + 0.05)

            gain.gain.setValueAtTime(0.05, now)
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)

            osc.start(now)
            osc.stop(now + 0.1)
        } else if (type === 'error') {
            // Low buzz
            osc.type = 'sawtooth'
            osc.frequency.setValueAtTime(150, now)
            osc.frequency.linearRampToValueAtTime(100, now + 0.2)

            gain.gain.setValueAtTime(0.1, now)
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)

            osc.start(now)
            osc.stop(now + 0.3)
        }

    } catch (e) {
        console.error('Audio play failed', e)
    }
}
