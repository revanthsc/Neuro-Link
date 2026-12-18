/**
 * Experimental movement & tremor frequency analysis.
 *
 * Computes a real Discrete Fourier Transform (DFT) over a rolling window of
 * gyroscope angular velocity magnitude samples (in °/s) to estimate dominant
 * oscillation frequency between 2 Hz and 12 Hz.
 *
 * This is a research signal-processing feature, not a medical diagnosis.
 */

const MIN_SAMPLES = 32;
const MIN_FREQ_HZ = 2;
const MAX_FREQ_HZ = 12;

export function analyzeTremorWindow(samples) {
  if (!samples || samples.length < MIN_SAMPLES) {
    return {
      ready: false,
      sampleCount: samples ? samples.length : 0,
      requiredSamples: MIN_SAMPLES,
      sampleRateHz: 0,
      dominantFreqHz: null,
      rmsDegPerSec: 0,
      bandLabel: 'Collecting samples',
      note: 'Hold your hand steady for a few seconds while movement samples are collected.',
    };
  }

  const n = samples.length;
  const durationSec = (samples[n - 1].t - samples[0].t) / 1000;
  const sampleRateHz = durationSec > 0.2 ? (n - 1) / durationSec : 20;

  // Compute mean-centered magnitudes
  const vals = samples.map((s) => s.mag);
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const centered = vals.map((v) => v - mean);

  const rms = Math.sqrt(centered.reduce((acc, v) => acc + v * v, 0) / n);

  // Apply Hann window before DFT to reduce spectral leakage
  const windowed = centered.map(
    (v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)))
  );

  // Evaluate DFT across 2–12 Hz at 0.25 Hz resolution
  let bestFreq = 0;
  let bestMag = 0;
  let totalPower = 0;

  for (let freq = MIN_FREQ_HZ; freq <= MAX_FREQ_HZ; freq += 0.25) {
    let re = 0;
    let im = 0;
    for (let k = 0; k < n; k++) {
      const angle = (2 * Math.PI * freq * k) / sampleRateHz;
      re += windowed[k] * Math.cos(angle);
      im -= windowed[k] * Math.sin(angle);
    }
    const mag = Math.sqrt(re * re + im * im) / (n / 2);
    totalPower += mag * mag;
    if (mag > bestMag) {
      bestMag = mag;
      bestFreq = freq;
    }
  }

  // Require both meaningful angular movement and a noticeable spectral peak
  const peakRatio = totalPower > 0 ? (bestMag * bestMag) / totalPower : 0;
  const hasPeriodicOscillation = rms >= 4.0 && bestMag >= 2.2 && peakRatio >= 0.08;

  let bandLabel = 'Low movement';
  let note = 'No clear periodic oscillation detected in the 2–12 Hz range.';

  if (hasPeriodicOscillation) {
    if (rms >= 20) {
      bandLabel = 'Noticeable periodic oscillation';
      note = `Measured an oscillation peak near ${bestFreq.toFixed(1)} Hz (${rms.toFixed(1)} °/s RMS). Experimental reading only — discuss persistent tremor with a clinician.`;
    } else {
      bandLabel = 'Mild periodic oscillation';
      note = `Detected a mild periodic peak near ${bestFreq.toFixed(1)} Hz (${rms.toFixed(1)} °/s RMS). Experimental signal observation, not a diagnosis.`;
    }
  } else if (rms >= 8) {
    bandLabel = 'Voluntary movement';
    note = 'Movement detected without a steady periodic tremor band.';
  }

  return {
    ready: true,
    sampleCount: n,
    requiredSamples: MIN_SAMPLES,
    sampleRateHz: Number(sampleRateHz.toFixed(1)),
    dominantFreqHz: hasPeriodicOscillation ? Number(bestFreq.toFixed(1)) : null,
    rmsDegPerSec: Number(rms.toFixed(1)),
    bandLabel,
    note,
  };
}
