window.CONFIG = {
  origin: { lat: 51.1283, lon: 71.4305 },
  cityFiles: ['city_center.json'],
  skyColor: 0x9ecae8,
  groundColor: 0x6f8a5a,
  exposure: 1.1,
  walkSpeed: 12,
  flySpeed: 40,
  drawDistance: 250,
  overallQuality: 'medium',
  graphicsQuality: 'medium',
  shadowQuality: 'off',
  cameraDistance: 6.5,
  cameraHeight: 2.4,
  lookSensitivity: 0.0055,

  presets: {
    low: { graphics: 'low', shadows: 'off', drawDistance: 150 },
    medium: { graphics: 'medium', shadows: 'off', drawDistance: 250 },
    high: { graphics: 'high', shadows: 'low', drawDistance: 450 }
  },

  pixelRatios: {
    low: 1,
    medium: 1.25,
    high: 'native'
  },

  anisotropy: {
    low: 2,
    medium: 4,
    high: 16
  },

  shadowSizes: {
    off: 0,
    low: 1024,
    high: 2048
  }
};
