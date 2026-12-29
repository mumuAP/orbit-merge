let ctx: AudioContext | undefined;
export let sound = localStorage.getItem("om.sound") === "on";
export function toggleSound() {
  sound = !sound;
  localStorage.setItem("om.sound", sound ? "on" : "off");
  cue(true);
}
export function cue(merge: boolean) {
  if (!sound || !window.AudioContext) return;
  try {
    const audio = (ctx ??= new AudioContext());
    if (audio.state === "suspended") void audio.resume().catch(() => {});
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      now = audio.currentTime;
    osc.frequency.setValueAtTime(merge ? 520 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(merge ? 820 : 110, now + 0.07);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    /* Optional feedback must never block input. */
  }
}
