// Lantern Deep: shared constants for canvas layout, levels, speeds and scoring.
(function (global) {
  'use strict';

  var Config = {
    canvasWidth: 1280,
    canvasHeight: 720,
    viewWidth: 880,
    hudX: 880,
    hudWidth: 400,
    tileSize: 44,
    lanternRadius: 3.2,
    torchRadius: 2.6,
    walkTilesPerSecond: 4.4,
    sprintTilesPerSecond: 6.8,
    sentinelTilesPerSecond: 3.7,
    sentinelChaseTilesPerSecond: 4.1,
    sentinelSightTiles: 4,
    staminaMax: 100,
    staminaDrainPerSecond: 26,
    staminaRegenPerSecond: 16,
    invulnerableSeconds: 1.4,
    scoreGem: 100,
    scoreKey: 250,
    scoreHeartBonus: 300,
    scoreTimeBonusPerSecond: 5,
    levels: [
      {
        id: 1,
        name: 'Verdant Court',
        cols: 21,
        rows: 15,
        seed: 1201,
        gems: 14,
        torches: 7,
        sentinels: 2,
        parSeconds: 150,
        palette: 'verdant'
      },
      {
        id: 2,
        name: 'Flooded Ruins',
        cols: 27,
        rows: 19,
        seed: 2202,
        gems: 18,
        torches: 9,
        sentinels: 3,
        parSeconds: 210,
        palette: 'flooded'
      },
      {
        id: 3,
        name: 'The Deep Hollow',
        cols: 33,
        rows: 23,
        seed: 3303,
        gems: 22,
        torches: 11,
        sentinels: 4,
        parSeconds: 280,
        palette: 'deep'
      }
    ]
  };

  function levelById(id) {
    for (var i = 0; i < Config.levels.length; i++) {
      if (Config.levels[i].id === id) return Config.levels[i];
    }
    return Config.levels[0];
  }

  Config.levelById = levelById;
  global.LanternDeep = global.LanternDeep || {};
  global.LanternDeep.Config = Config;
  if (typeof module !== 'undefined' && module.exports) module.exports = Config;
})(typeof window !== 'undefined' ? window : globalThis);
