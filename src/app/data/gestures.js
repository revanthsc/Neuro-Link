// Default configured gestures.
// Recognition accuracy is marked null ("Not evaluated") unless measured in a real test.

export const DEFAULT_GESTURES = [
  {
    id: 'swipe-right',
    name: 'Swipe right',
    action: 'next-item',
    enabled: true,
    calibrated: true,
    type: 'motion',
    description: 'Open hand with a quick rightward wrist yaw movement.',
    template: {
      fingers: { thumb: 15, index: 12, middle: 12, ring: 14, little: 16 },
      wristYawMin: 35,
    },
    tolerance: 22,
    evaluatedAccuracy: null,
    usageCount: 0,
  },
  {
    id: 'fist-clench',
    name: 'Fist clench',
    action: 'pause-play',
    enabled: true,
    calibrated: true,
    type: 'pose',
    description: 'All four fingers curled inward with thumb folded across.',
    template: {
      fingers: { thumb: 65, index: 85, middle: 88, ring: 85, little: 80 },
    },
    tolerance: 20,
    evaluatedAccuracy: null,
    usageCount: 0,
  },
  {
    id: 'wave',
    name: 'Wave',
    action: 'confirm',
    enabled: true,
    calibrated: true,
    type: 'motion',
    description: 'Open palm with gentle side-to-side wrist roll.',
    template: {
      fingers: { thumb: 18, index: 10, middle: 10, ring: 12, little: 15 },
      wristRollAbsMin: 30,
    },
    tolerance: 22,
    evaluatedAccuracy: null,
    usageCount: 0,
  },
  {
    id: 'thumbs-up',
    name: 'Thumbs up',
    action: 'scroll-down',
    enabled: false,
    calibrated: true,
    type: 'pose',
    description: 'Thumb extended upward with the other four fingers closed.',
    template: {
      fingers: { thumb: 10, index: 85, middle: 88, ring: 85, little: 82 },
    },
    tolerance: 20,
    evaluatedAccuracy: null,
    usageCount: 0,
  },
];
