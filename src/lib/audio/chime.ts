export type ChimeKind = "bead" | "transition" | "complete";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  if (!audioCtx || audioCtx.state === "closed") {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function triggerTone(
  ctx: AudioContext,
  startOffsetSeconds: number,
  frequencyHz: number,
  peakGain: number,
  decaySeconds: number,
): void {
  const startTime = ctx.currentTime + startOffsetSeconds;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, startTime);
  master.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
  master.gain.exponentialRampToValueAtTime(0.0001, startTime + decaySeconds);
  master.connect(ctx.destination);

  // Fundamental + gentle octave/fifth bell partials
  const oscMain = ctx.createOscillator();
  oscMain.type = "sine";
  oscMain.frequency.setValueAtTime(frequencyHz, startTime);
  oscMain.connect(master);
  oscMain.start(startTime);
  oscMain.stop(startTime + decaySeconds + 0.04);

  const partialGain = ctx.createGain();
  partialGain.gain.setValueAtTime(0.28, startTime);
  partialGain.connect(master);

  const oscOvertone = ctx.createOscillator();
  oscOvertone.type = "sine";
  oscOvertone.frequency.setValueAtTime(frequencyHz * 2.0, startTime);
  oscOvertone.connect(partialGain);
  oscOvertone.start(startTime);
  oscOvertone.stop(startTime + decaySeconds * 0.75);
}

/**
 * Synthesize a gentle, zero-download soft bell chime via the Web Audio API.
 * Gracefully no-ops when muted or when Web Audio is unavailable.
 */
export function playRosaryChime(
  enabled: boolean,
  kind: ChimeKind = "bead",
): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (kind === "bead") {
      // Soft A5 bell tap
      triggerTone(ctx, 0, 880, 0.06, 0.45);
    } else if (kind === "transition") {
      // Calm fifth interval (D5 -> A5)
      triggerTone(ctx, 0, 587.33, 0.075, 0.75);
      triggerTone(ctx, 0.14, 880, 0.065, 0.85);
    } else {
      // Gentle completion cadence (D5 -> F#5 -> A5)
      triggerTone(ctx, 0, 587.33, 0.08, 0.9);
      triggerTone(ctx, 0.16, 739.99, 0.075, 0.95);
      triggerTone(ctx, 0.34, 880, 0.085, 1.3);
    }
  } catch {
    // Ignore audio context autoplay/hardware restrictions gracefully
  }
}
