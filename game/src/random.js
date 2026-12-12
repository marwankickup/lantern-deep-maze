// Seeded pseudo-random helpers so every maze is reproducible from its seed.
(function (global) {
  'use strict';

  function makeSeededRandom(seed) {
    var state = (seed >>> 0) || 1;
    function nextUnit() {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function nextInt(maxExclusive) {
      return Math.floor(nextUnit() * maxExclusive);
    }
    function pick(list) {
      return list[nextInt(list.length)];
    }
    function shuffle(list) {
      var copy = list.slice();
      for (var i = copy.length - 1; i > 0; i--) {
        var j = nextInt(i + 1);
        var tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    }
    function chance(probability) {
      return nextUnit() < probability;
    }
    return { nextUnit: nextUnit, nextInt: nextInt, pick: pick, shuffle: shuffle, chance: chance };
  }

  function hashTile(x, y, salt) {
    var h = (x * 374761393 + y * 668265263 + (salt || 0) * 974634) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  var Random = { makeSeededRandom: makeSeededRandom, hashTile: hashTile };
  global.LanternDeep = global.LanternDeep || {};
  global.LanternDeep.Random = Random;
  if (typeof module !== 'undefined' && module.exports) module.exports = Random;
})(typeof window !== 'undefined' ? window : globalThis);
