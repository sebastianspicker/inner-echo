const GLIDE_SECONDS = 0.015

/** Moves a gain to a new value in about 50 ms; a step in one sample would click. */
export function glideTo(param: AudioParam, value: number, now: number): void {
  param.setTargetAtTime(value, now, GLIDE_SECONDS)
}
