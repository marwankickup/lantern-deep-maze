// Deterministic staged scenes for screenshots, selected with ?shot=<name>.
(function (global) {
  'use strict';

  var Config = global.LanternDeep.Config;
  var Maze = global.LanternDeep.Maze;
  var World = global.LanternDeep.World;

  function walkPlayerTo(world, target, maxSeconds) {
    World.setAutoWalkTarget(world, target.x, target.y);
    var steps = Math.floor((maxSeconds || 240) * 30);
    for (var i = 0; i < steps; i++) {
      World.updateWorld(world, 1 / 30, { dx: 0, dy: 0, sprint: false });
      if (world.player.x === target.x && world.player.y === target.y && !world.player.movingTo) return true;
      if (world.status !== 'playing') return world.player.x === target.x && world.player.y === target.y;
    }
    return false;
  }

  function parkSentinels(world) {
    var saved = world.sentinels;
    world.sentinels = [];
    return saved;
  }

  function placeSentinelNearPlayer(world, sentinel, tileDistance) {
    var p = world.player;
    var candidates = [];
    for (var y = p.y - 6; y <= p.y + 6; y++) {
      for (var x = p.x - 6; x <= p.x + 6; x++) {
        if (!Maze.isFloor(world.maze, x, y)) continue;
        var d = Math.abs(x - p.x) + Math.abs(y - p.y);
        if (d === tileDistance) candidates.push({ x: x, y: y });
      }
    }
    var spot = candidates.length > 0 ? candidates[0] : { x: p.x, y: p.y };
    sentinel.x = spot.x;
    sentinel.y = spot.y;
    sentinel.px = spot.x;
    sentinel.py = spot.y;
    sentinel.movingTo = null;
    sentinel.mode = 'chase';
    sentinel.path = [];
    world.explored[Maze.tileKey(spot.x, spot.y)] = true;
    return sentinel;
  }

  function revealAround(world, center, radius) {
    for (var y = center.y - radius; y <= center.y + radius; y++) {
      for (var x = center.x - radius; x <= center.x + radius; x++) {
        if (x < 0 || y < 0 || x >= world.maze.width || y >= world.maze.height) continue;
        world.explored[Maze.tileKey(x, y)] = true;
      }
    }
  }

  function stageCoverPlay() {
    var world = World.createWorld(2, Config.levelById(2).seed);
    var sentinels = parkSentinels(world);
    walkPlayerTo(world, world.keys[0]);
    var midway = Maze.findPath(world.maze, { x: world.player.x, y: world.player.y }, world.keys[1]);
    if (midway && midway.length > 8) {
      walkPlayerTo(world, midway[midway.length - 4]);
    }
    world.timerSeconds = 84.6;
    world.timerStarted = true;
    world.gate.seen = true;
    revealAround(world, world.gate, 2);
    world.sentinels = sentinels;
    if (world.sentinels[0]) placeSentinelNearPlayer(world, world.sentinels[0], 3);
    World.markExplored(world);
    world.floaters = [{ x: world.player.x, y: world.player.y - 0.6, text: 'SUN KEY +250', color: '#ffe27a', age: 0.25, life: 1.15 }];
    return { world: world, screen: 'playing', revealMap: false };
  }

  function stageTitle() {
    var world = World.createWorld(1, Config.levelById(1).seed);
    return {
      world: world,
      screen: 'title',
      revealMap: false,
      bestTimes: { 1: 118.4, 2: 176.9 }
    };
  }

  function stageDeep() {
    var world = World.createWorld(3, Config.levelById(3).seed);
    var sentinels = parkSentinels(world);
    walkPlayerTo(world, world.keys[0]);
    walkPlayerTo(world, world.keys[1]);
    var towardGate = Maze.findPath(world.maze, { x: world.player.x, y: world.player.y }, world.gate);
    if (towardGate && towardGate.length > 10) {
      walkPlayerTo(world, towardGate[Math.floor(towardGate.length * 0.35)]);
    }
    world.timerSeconds = 132.4;
    world.timerStarted = true;
    world.stamina = 46;
    world.gate.seen = true;
    revealAround(world, world.gate, 2);
    world.sentinels = sentinels;
    if (world.sentinels[0]) placeSentinelNearPlayer(world, world.sentinels[0], 2);
    if (world.sentinels[1]) placeSentinelNearPlayer(world, world.sentinels[1], 5);
    var neighbors = Maze.floorNeighbors(world.maze, world.player.x, world.player.y);
    if (neighbors.length > 0) {
      world.player.movingTo = neighbors[0];
      world.player.progress = 0.5;
      world.player.px = world.player.x + (neighbors[0].x - world.player.x) * 0.5;
      world.player.py = world.player.y + (neighbors[0].y - world.player.y) * 0.5;
      world.player.walkPhase = 2.2;
    }
    World.markExplored(world);
    return { world: world, screen: 'playing', revealMap: false };
  }

  function stageWin() {
    var world = World.createWorld(1, Config.levelById(1).seed);
    parkSentinels(world);
    walkPlayerTo(world, world.keys[0]);
    walkPlayerTo(world, world.keys[1]);
    walkPlayerTo(world, world.keys[2]);
    var gemTarget = Math.ceil(world.gems.length * 0.72);
    world.gems.forEach(function (gem) {
      if (world.gemsCollected < gemTarget && !gem.taken) {
        gem.taken = true;
        world.gemsCollected++;
        world.score += Config.scoreGem;
      }
    });
    world.timerSeconds = 40;
    world.timerStarted = true;
    walkPlayerTo(world, world.gate);
    if (world.status !== 'won') {
      world.player.x = world.gate.x;
      world.player.y = world.gate.y;
      world.player.px = world.gate.x;
      world.player.py = world.gate.y;
      World.updateWorld(world, 1 / 30, { dx: 0, dy: 0, sprint: false });
    }
    // Present a clean three-star finish: re-derive bonuses from the staged time.
    world.timerSeconds = 96.2;
    var baseScore = world.score - (world.result ? world.result.timeBonus + world.result.heartBonus : 0);
    var timeBonus = Math.max(0, Math.round((world.level.parSeconds - world.timerSeconds) * Config.scoreTimeBonusPerSecond));
    var heartBonus = world.hearts * Config.scoreHeartBonus;
    world.score = baseScore + timeBonus + heartBonus;
    world.result = {
      timeSeconds: world.timerSeconds,
      steps: world.steps,
      gems: world.gemsCollected,
      gemsTotal: world.gems.length,
      heartsLeft: world.hearts,
      timeBonus: timeBonus,
      heartBonus: heartBonus,
      score: world.score,
      exploredPercent: World.exploredPercent(world),
      stars: World.computeStars(world)
    };
    return { world: world, screen: 'won', revealMap: true, totalScore: world.score };
  }

  function stageShot(name) {
    if (name === 'title') return stageTitle();
    if (name === 'deep') return stageDeep();
    if (name === 'win') return stageWin();
    return stageCoverPlay();
  }

  var Shots = { stageShot: stageShot, walkPlayerTo: walkPlayerTo };
  global.LanternDeep = global.LanternDeep || {};
  global.LanternDeep.Shots = Shots;
})(typeof window !== 'undefined' ? window : globalThis);
