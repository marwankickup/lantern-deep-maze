// World state: player movement, sentinels, pickups, explored map, timer and scoring.
(function (global) {
  'use strict';

  var Config = global.LanternDeep && global.LanternDeep.Config
    ? global.LanternDeep.Config
    : (typeof require !== 'undefined' ? require('./config.js') : null);
  var Maze = global.LanternDeep && global.LanternDeep.Maze
    ? global.LanternDeep.Maze
    : (typeof require !== 'undefined' ? require('./maze.js') : null);
  var Random = global.LanternDeep && global.LanternDeep.Random
    ? global.LanternDeep.Random
    : (typeof require !== 'undefined' ? require('./random.js') : null);

  function formatTime(seconds) {
    var total = Math.max(0, seconds);
    var minutes = Math.floor(total / 60);
    var secs = Math.floor(total % 60);
    var tenths = Math.floor((total * 10) % 10);
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return pad(minutes) + ':' + pad(secs) + '.' + tenths;
  }

  function createWorld(levelId, seedOverride) {
    var level = Config.levelById(levelId);
    var seed = typeof seedOverride === 'number' ? seedOverride : level.seed;
    var maze = Maze.generateMaze(level.cols, level.rows, seed);
    var features = Maze.placeFeatures(maze, level);
    var rng = Random.makeSeededRandom(seed * 31 + 7);

    var world = {
      level: level,
      seed: seed,
      maze: maze,
      gate: features.gate,
      keys: features.keys,
      gems: features.gems,
      torches: features.torches,
      puddles: features.puddles,
      player: {
        x: features.start.x,
        y: features.start.y,
        px: features.start.x,
        py: features.start.y,
        facing: 'east',
        movingTo: null,
        progress: 0,
        walkPhase: 0
      },
      sentinels: features.sentinelSpawns.map(function (s, i) {
        return {
          x: s.x, y: s.y, px: s.x, py: s.y,
          movingTo: null, progress: 0,
          mode: 'patrol', repathTimer: i * 0.13, wanderTimer: 0,
          path: [], phase: rng.nextUnit() * 6.28
        };
      }),
      autoPath: [],
      explored: {},
      visited: {},
      timerSeconds: 0,
      timerStarted: false,
      steps: 0,
      score: 0,
      hearts: 3,
      stamina: Config.staminaMax,
      keysCollected: 0,
      gemsCollected: 0,
      gateOpen: false,
      invulnerableTimer: 0,
      status: 'playing',
      particles: [],
      floaters: [],
      events: [],
      rng: rng,
      elapsed: 0
    };
    markExplored(world);
    world.visited[Maze.tileKey(world.player.x, world.player.y)] = true;
    return world;
  }

  function markExplored(world) {
    var p = world.player;
    var radius = Config.lanternRadius;
    var minX = Math.floor(p.px - radius - 1);
    var maxX = Math.ceil(p.px + radius + 1);
    var minY = Math.floor(p.py - radius - 1);
    var maxY = Math.ceil(p.py + radius + 1);
    for (var y = minY; y <= maxY; y++) {
      for (var x = minX; x <= maxX; x++) {
        if (x < 0 || y < 0 || x >= world.maze.width || y >= world.maze.height) continue;
        var dx = x - p.px;
        var dy = y - p.py;
        if (Math.sqrt(dx * dx + dy * dy) <= radius + 0.4) {
          world.explored[Maze.tileKey(x, y)] = true;
        }
      }
    }
    world.torches.forEach(function (torch) {
      var dx = torch.x - p.px;
      var dy = torch.y - p.py;
      if (Math.sqrt(dx * dx + dy * dy) > 7) return;
      var tr = Config.torchRadius;
      for (var ty = torch.y - 3; ty <= torch.y + 3; ty++) {
        for (var tx = torch.x - 3; tx <= torch.x + 3; tx++) {
          if (tx < 0 || ty < 0 || tx >= world.maze.width || ty >= world.maze.height) continue;
          var ddx = tx - torch.x;
          var ddy = ty - torch.y;
          if (Math.sqrt(ddx * ddx + ddy * ddy) <= tr + 0.4) {
            world.explored[Maze.tileKey(tx, ty)] = true;
          }
        }
      }
    });
    world.keys.forEach(function (key) {
      if (world.explored[Maze.tileKey(key.x, key.y)]) key.seen = true;
    });
    if (world.explored[Maze.tileKey(world.gate.x, world.gate.y)]) world.gate.seen = true;
  }

  function exploredPercent(world) {
    var total = 0;
    var seen = 0;
    for (var y = 0; y < world.maze.height; y++) {
      for (var x = 0; x < world.maze.width; x++) {
        if (Maze.isFloor(world.maze, x, y)) {
          total++;
          if (world.explored[Maze.tileKey(x, y)]) seen++;
        }
      }
    }
    return total === 0 ? 0 : Math.round((seen / total) * 100);
  }

  function spawnParticles(world, x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var angle = world.rng.nextUnit() * Math.PI * 2;
      var speed = 0.6 + world.rng.nextUnit() * 1.8;
      world.particles.push({
        x: x, y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        life: 0.7 + world.rng.nextUnit() * 0.5,
        age: 0,
        color: color,
        size: 2 + world.rng.nextUnit() * 3
      });
    }
  }

  function addFloater(world, x, y, text, color) {
    world.floaters.push({ x: x, y: y, text: text, color: color, age: 0, life: 1.15 });
  }

  function pushEvent(world, name) {
    world.events.push(name);
  }

  function directionName(dx, dy) {
    if (dx > 0) return 'east';
    if (dx < 0) return 'west';
    if (dy > 0) return 'south';
    return 'north';
  }

  function playerSpeed(world, sprinting) {
    return sprinting ? Config.sprintTilesPerSecond : Config.walkTilesPerSecond;
  }

  function beginPlayerStep(world, dx, dy) {
    var p = world.player;
    var nx = p.x + dx;
    var ny = p.y + dy;
    p.facing = directionName(dx, dy);
    if (!Maze.isFloor(world.maze, nx, ny)) return false;
    p.movingTo = { x: nx, y: ny };
    p.progress = 0;
    if (!world.timerStarted) {
      world.timerStarted = true;
      pushEvent(world, 'start');
    }
    return true;
  }

  function arrivePlayerTile(world) {
    var p = world.player;
    p.x = p.movingTo.x;
    p.y = p.movingTo.y;
    p.px = p.x;
    p.py = p.y;
    p.movingTo = null;
    p.progress = 0;
    world.steps++;
    world.visited[Maze.tileKey(p.x, p.y)] = true;
    markExplored(world);
    collectAtPlayerTile(world);
  }

  function collectAtPlayerTile(world) {
    var p = world.player;
    world.gems.forEach(function (gem) {
      if (!gem.taken && gem.x === p.x && gem.y === p.y) {
        gem.taken = true;
        world.gemsCollected++;
        world.score += Config.scoreGem;
        spawnParticles(world, p.x, p.y, '#7fe7ff', 12);
        addFloater(world, p.x, p.y - 0.4, '+100', '#aef3ff');
        pushEvent(world, 'gem');
      }
    });
    world.keys.forEach(function (key) {
      if (!key.taken && key.x === p.x && key.y === p.y) {
        key.taken = true;
        world.keysCollected++;
        world.score += Config.scoreKey;
        spawnParticles(world, p.x, p.y, '#ffd34d', 20);
        addFloater(world, p.x, p.y - 0.4, 'SUN KEY +250', '#ffe27a');
        pushEvent(world, 'key');
        if (world.keysCollected >= 3 && !world.gateOpen) {
          world.gateOpen = true;
          world.gate.seen = true;
          addFloater(world, p.x, p.y - 1.1, 'THE GATE IS OPEN!', '#ffd34d');
          pushEvent(world, 'gateOpen');
        }
      }
    });
    if (p.x === world.gate.x && p.y === world.gate.y) {
      if (world.gateOpen) {
        finishLevel(world);
      } else {
        addFloater(world, p.x, p.y - 0.4, 'LOCKED: FIND ' + (3 - world.keysCollected) + ' MORE KEY(S)', '#ffb3a0');
        pushEvent(world, 'locked');
        knockPlayerBack(world);
      }
    }
  }

  function knockPlayerBack(world) {
    var p = world.player;
    var back = { east: { dx: -1, dy: 0 }, west: { dx: 1, dy: 0 }, south: { dx: 0, dy: -1 }, north: { dx: 0, dy: 1 } }[p.facing];
    var nx = p.x + back.dx;
    var ny = p.y + back.dy;
    if (Maze.isFloor(world.maze, nx, ny)) {
      p.x = nx;
      p.y = ny;
      p.px = nx;
      p.py = ny;
    }
    world.autoPath = [];
  }

  function finishLevel(world) {
    world.status = 'won';
    var timeBonus = Math.max(0, Math.round((world.level.parSeconds - world.timerSeconds) * Config.scoreTimeBonusPerSecond));
    var heartBonus = world.hearts * Config.scoreHeartBonus;
    world.score += timeBonus + heartBonus;
    world.result = {
      timeSeconds: world.timerSeconds,
      steps: world.steps,
      gems: world.gemsCollected,
      gemsTotal: world.gems.length,
      heartsLeft: world.hearts,
      timeBonus: timeBonus,
      heartBonus: heartBonus,
      score: world.score,
      exploredPercent: exploredPercent(world),
      stars: computeStars(world)
    };
    spawnParticles(world, world.gate.x, world.gate.y, '#ffd34d', 42);
    pushEvent(world, 'win');
  }

  function computeStars(world) {
    var stars = 1;
    if (world.timerSeconds <= world.level.parSeconds) stars++;
    if (world.gemsCollected >= Math.ceil(world.gems.length * 0.6) && world.hearts >= 2) stars++;
    return Math.min(3, stars);
  }

  function hurtPlayer(world, sentinel) {
    if (world.invulnerableTimer > 0 || world.status !== 'playing') return;
    world.hearts--;
    world.invulnerableTimer = Config.invulnerableSeconds;
    spawnParticles(world, world.player.x, world.player.y, '#ff7a6b', 16);
    addFloater(world, world.player.x, world.player.y - 0.4, '-1 HEART', '#ff9d8a');
    pushEvent(world, 'hit');
    var dx = world.player.x - sentinel.x;
    var dy = world.player.y - sentinel.y;
    if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) dx = dx > 0 ? 1 : -1, dy = 0;
    else if (dy !== 0) dy = dy > 0 ? 1 : -1, dx = 0;
    else { dx = 1; dy = 0; }
    var nx = world.player.x + dx;
    var ny = world.player.y + dy;
    world.player.movingTo = null;
    world.autoPath = [];
    if (Maze.isFloor(world.maze, nx, ny)) {
      world.player.x = nx;
      world.player.y = ny;
      world.player.px = nx;
      world.player.py = ny;
    }
    if (world.hearts <= 0) {
      world.status = 'failed';
      pushEvent(world, 'fail');
    }
  }

  function updateSentinel(world, sentinel, dt) {
    var p = world.player;
    var tileDistance = Math.abs(sentinel.x - p.x) + Math.abs(sentinel.y - p.y);
    var canSee = tileDistance <= Config.sentinelSightTiles &&
      Maze.hasLineOfSight(world.maze, { x: sentinel.x, y: sentinel.y }, { x: p.x, y: p.y });
    sentinel.mode = canSee ? 'chase' : 'patrol';
    sentinel.repathTimer -= dt;

    if (sentinel.movingTo) {
      var speed = sentinel.mode === 'chase' ? Config.sentinelChaseTilesPerSecond : Config.sentinelTilesPerSecond;
      sentinel.progress += dt * speed;
      sentinel.px = sentinel.x + (sentinel.movingTo.x - sentinel.x) * Math.min(1, sentinel.progress);
      sentinel.py = sentinel.y + (sentinel.movingTo.y - sentinel.y) * Math.min(1, sentinel.progress);
      if (sentinel.progress >= 1) {
        sentinel.x = sentinel.movingTo.x;
        sentinel.y = sentinel.movingTo.y;
        sentinel.px = sentinel.x;
        sentinel.py = sentinel.y;
        sentinel.movingTo = null;
        sentinel.progress = 0;
        if (sentinel.path.length > 0) sentinel.path.shift();
      }
      return;
    }

    if (sentinel.mode === 'chase') {
      if (sentinel.repathTimer <= 0 || sentinel.path.length === 0) {
        var path = Maze.findPath(world.maze, { x: sentinel.x, y: sentinel.y }, { x: p.x, y: p.y });
        sentinel.path = path ? path.slice(1) : [];
        sentinel.repathTimer = 0.4;
      }
    } else if (sentinel.path.length === 0) {
      sentinel.wanderTimer -= dt;
      if (sentinel.wanderTimer <= 0) {
        var neighbors = Maze.floorNeighbors(world.maze, sentinel.x, sentinel.y);
        if (neighbors.length > 0) sentinel.path = [world.rng.pick(neighbors)];
        sentinel.wanderTimer = 0.5 + world.rng.nextUnit() * 0.9;
      }
    }

    if (sentinel.path.length > 0) {
      var next = sentinel.path[0];
      if (Maze.isFloor(world.maze, next.x, next.y)) {
        sentinel.movingTo = { x: next.x, y: next.y };
        sentinel.progress = 0;
      } else {
        sentinel.path = [];
      }
    }
  }

  function setAutoWalkTarget(world, tx, ty) {
    if (!Maze.isFloor(world.maze, tx, ty)) return false;
    var from = world.player.movingTo || { x: world.player.x, y: world.player.y };
    var path = Maze.findPath(world.maze, from, { x: tx, y: ty });
    if (!path || path.length < 2) return false;
    world.autoPath = path.slice(1);
    return true;
  }

  function updateWorld(world, dt, input) {
    world.events = [];
    if (world.status !== 'playing') {
      updateEffects(world, dt);
      return world;
    }
    world.elapsed += dt;
    if (world.timerStarted) world.timerSeconds += dt;
    if (world.invulnerableTimer > 0) world.invulnerableTimer -= dt;

    var p = world.player;
    var wantSprint = !!(input && input.sprint) && world.stamina > 1;
    var sprinting = wantSprint && (p.movingTo || input.dx || input.dy || world.autoPath.length > 0);
    if (sprinting) world.stamina = Math.max(0, world.stamina - Config.staminaDrainPerSecond * dt);
    else world.stamina = Math.min(Config.staminaMax, world.stamina + Config.staminaRegenPerSecond * dt);

    if (!p.movingTo) {
      if (input && (input.dx || input.dy)) {
        world.autoPath = [];
        beginPlayerStep(world, input.dx, input.dy);
      } else if (world.autoPath.length > 0) {
        var next = world.autoPath[0];
        if (beginPlayerStep(world, next.x - p.x, next.y - p.y)) world.autoPath.shift();
        else world.autoPath = [];
      }
    }

    if (p.movingTo) {
      p.progress += dt * playerSpeed(world, sprinting);
      p.walkPhase += dt * (sprinting ? 11 : 8);
      var t = Math.min(1, p.progress);
      p.px = p.x + (p.movingTo.x - p.x) * t;
      p.py = p.y + (p.movingTo.y - p.y) * t;
      if (p.progress >= 1) {
        arrivePlayerTile(world);
        if (world.status === 'playing' && input && (input.dx || input.dy)) {
          beginPlayerStep(world, input.dx, input.dy);
        } else if (world.status === 'playing' && world.autoPath.length > 0) {
          var following = world.autoPath[0];
          if (beginPlayerStep(world, following.x - p.x, following.y - p.y)) world.autoPath.shift();
        }
      }
    } else {
      p.walkPhase = 0;
    }

    markExplored(world);
    world.sentinels.forEach(function (sentinel) { updateSentinel(world, sentinel, dt); });
    world.sentinels.forEach(function (sentinel) {
      var dx = sentinel.px - p.px;
      var dy = sentinel.py - p.py;
      if (Math.sqrt(dx * dx + dy * dy) < 0.52) hurtPlayer(world, sentinel);
    });
    updateEffects(world, dt);
    return world;
  }

  function updateEffects(world, dt) {
    world.particles = world.particles.filter(function (particle) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 1.4 * dt;
      return particle.age < particle.life;
    });
    world.floaters = world.floaters.filter(function (floater) {
      floater.age += dt;
      floater.y -= dt * 0.55;
      return floater.age < floater.life;
    });
  }

  var World = {
    formatTime: formatTime,
    createWorld: createWorld,
    updateWorld: updateWorld,
    setAutoWalkTarget: setAutoWalkTarget,
    markExplored: markExplored,
    exploredPercent: exploredPercent,
    computeStars: computeStars,
    spawnParticles: spawnParticles,
    addFloater: addFloater
  };
  global.LanternDeep = global.LanternDeep || {};
  global.LanternDeep.World = World;
  if (typeof module !== 'undefined' && module.exports) module.exports = World;
})(typeof window !== 'undefined' ? window : globalThis);
