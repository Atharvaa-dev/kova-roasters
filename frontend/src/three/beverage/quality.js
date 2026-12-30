/**
 * Adaptive graphics quality tiers for Three.js scenes.
 * Automatically picks HIGH, BALANCED, or LOW based on device capabilities,
 * while letting users override it manually from the 3D Experience controls.
 */
export const QUALITY_PRESETS = {
  HIGH: {
    id: 'HIGH',
    label: 'High',
    pixelRatioCap: 2,
    antialias: true,
    latheSegments: 56,
    condensationCount: 96,
    bubbleCount: 18,
    steamEnabled: true,
    envResolution: 0.04,
  },
  BALANCED: {
    id: 'BALANCED',
    label: 'Balanced',
    pixelRatioCap: 1.5,
    antialias: true,
    latheSegments: 36,
    condensationCount: 52,
    bubbleCount: 10,
    steamEnabled: true,
    envResolution: 0.08,
  },
  LOW: {
    id: 'LOW',
    label: 'Lite',
    pixelRatioCap: 1.0,
    antialias: false,
    latheSegments: 24,
    condensationCount: 0,
    bubbleCount: 6,
    steamEnabled: false,
    envResolution: 0.12,
  },
};

function detectAutoQuality() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return QUALITY_PRESETS.BALANCED;
  }
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const narrow = window.innerWidth < 640;

  if (cores <= 2 || mem <= 2) return QUALITY_PRESETS.LOW;
  if (narrow || cores <= 4 || mem <= 4) return QUALITY_PRESETS.BALANCED;
  return QUALITY_PRESETS.HIGH;
}

export function resolveQualityPreset(preference = 'AUTO') {
  if (preference && QUALITY_PRESETS[preference]) return QUALITY_PRESETS[preference];
  return detectAutoQuality();
}
