// Maze generation (recursive backtracker), feature placement and A* pathfinding.
// Works in the browser and under Node for tests.
(function (global) {
  'use strict';

  var Random = global.LanternDeep && global.LanternDeep.Random
    ? global.LanternDeep.Random
    : (typeof require !== 'undefined' ? require('./random.js') : null);

  var DIRS = [
    { dx: 0, dy: -1, name: 'north' },
    { dx: 1, dy: 0, name: 'east' },
    { dx: 0, dy: 1, name: 'south' },
    { dx: -1, dy: 0, name: 'west' }
  ];

  function tileKey(x, y) {
    return x + ',' + y;
  }

  function generateMaze(cols, rows, seed) {
    var rng = Random.makeSeededRandom(seed);
    var width = cols * 2 + 1;
    var height = rows * 2 + 1;
    var walls = [];
    var y, x;
    for (y = 0; y < height; y++) {
      var row = [];
      for (x = 0; x < width; x++) row.push(true);
      walls.push(row);
    }

    // Carve cells with an iterative recursive backtracker.
    var visited = {};
    var stack = [{ cx: 0, cy: rows - 1 }];
    visited['0,' + (rows - 1)] = true;
    walls[(rows - 1) * 2 + 1][1] = false;
    while (stack.length > 0) {
      var current = stack[stack.length - 1];
      var options = [];
      for (var i = 0; i < DIRS.length; i++) {
        var nx = current.cx + DIRS[i].dx;
        var ny = current.cy + DIRS[i].dy;
        if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !visited[nx + ',' + ny]) {
          options.push({ cx: nx, cy: ny, dx: DIRS[i].dx, dy: DIRS[i].dy });
        }
      }
      if (options.length === 0) {
        stack.pop();
        continue;
      }
      var next = rng.pick(options);
      var wallX = current.cx * 2 + 1 + next.dx;
      var wallY = current.cy * 2 + 1 + next.dy;
      walls[wallY][wallX] = false;
      walls[next.cy * 2 + 1][next.cx * 2 + 1] = false;
      visited[next.cx + ',' + next.cy] = true;
      stack.push({ cx: next.cx, cy: next.cy });
    }

    // Knock a few extra loops open so chases have escape routes.
    var loopCount = Math.floor(cols * rows / 28);
    for (var n = 0; n < loopCount; n++) {
      var lx = 1 + rng.nextInt(width - 2);
      var ly = 1 + rng.nextInt(height - 2);
      if ((lx % 2 === 0) !== (ly % 2 === 0)) walls[ly][lx] = false;
    }

    return { cols: cols, rows: rows, width: width, height: height, walls: walls, seed: seed };
  }

  function isFloor(maze, x, y) {
    if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return false;
    return !maze.walls[y][x];
  }

  function floorNeighbors(maze, x, y) {
    var out = [];
    for (var i = 0; i < DIRS.length; i++) {
      var nx = x + DIRS[i].dx;
      var ny = y + DIRS[i].dy;
      if (isFloor(maze, nx, ny)) out.push({ x: nx, y: ny });
    }
    return out;
  }

  function computeDistances(maze, start) {
    var dist = {};
    dist[tileKey(start.x, start.y)] = 0;
    var queue = [{ x: start.x, y: start.y }];
    var head = 0;
    while (head < queue.length) {
      var cur = queue[head++];
      var d = dist[tileKey(cur.x, cur.y)];
      var neighbors = floorNeighbors(maze, cur.x, cur.y);
      for (var i = 0; i < neighbors.length; i++) {
        var k = tileKey(neighbors[i].x, neighbors[i].y);
        if (dist[k] === undefined) {
          dist[k] = d + 1;
          queue.push(neighbors[i]);
        }
      }
    }
    return dist;
  }

  function findPath(maze, start, goal) {
    if (!isFloor(maze, start.x, start.y) || !isFloor(maze, goal.x, goal.y)) return null;
    var open = [{ x: start.x, y: start.y, g: 0, f: 0 }];
    var cameFrom = {};
    var gScore = {};
    gScore[tileKey(start.x, start.y)] = 0;
    var closed = {};
    function heuristic(p) {
      return Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y);
    }
    open[0].f = heuristic(start);
    while (open.length > 0) {
      var bestIndex = 0;
      for (var i = 1; i < open.length; i++) {
        if (open[i].f < open[bestIndex].f) bestIndex = i;
      }
      var current = open.splice(bestIndex, 1)[0];
      var currentKey = tileKey(current.x, current.y);
      if (current.x === goal.x && current.y === goal.y) {
        var path = [{ x: current.x, y: current.y }];
        var k = currentKey;
        while (cameFrom[k]) {
          var prev = cameFrom[k];
          path.unshift({ x: prev.x, y: prev.y });
          k = tileKey(prev.x, prev.y);
        }
        return path;
      }
      if (closed[currentKey]) continue;
      closed[currentKey] = true;
      var neighbors = floorNeighbors(maze, current.x, current.y);
      for (var j = 0; j < neighbors.length; j++) {
        var nb = neighbors[j];
        var nbKey = tileKey(nb.x, nb.y);
        var tentative = current.g + 1;
        if (gScore[nbKey] === undefined || tentative < gScore[nbKey]) {
          gScore[nbKey] = tentative;
          cameFrom[nbKey] = { x: current.x, y: current.y };
          open.push({ x: nb.x, y: nb.y, g: tentative, f: tentative + heuristic(nb) });
        }
      }
    }
    return null;
  }

  function hasLineOfSight(maze, a, b) {
    var steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2;
    if (steps === 0) return true;
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      var x = Math.round(a.x + (b.x - a.x) * t);
      var y = Math.round(a.y + (b.y - a.y) * t);
      if (!isFloor(maze, x, y)) return false;
    }
    return true;
  }

  function placeFeatures(maze, level) {
    var rng = Random.makeSeededRandom(level.seed * 7 + 13);
    var start = { x: 1, y: maze.height - 2 };
    var dist = computeDistances(maze, start);

    var floorTiles = [];
    var deadEnds = [];
    for (var y = 1; y < maze.height - 1; y += 2) {
      for (var x = 1; x < maze.width - 1; x += 2) {
        if (!isFloor(maze, x, y)) continue;
        floorTiles.push({ x: x, y: y });
        if (floorNeighbors(maze, x, y).length === 1) deadEnds.push({ x: x, y: y });
      }
    }

    // The golden gate sits at the farthest reachable cell from the start.
    var gate = floorTiles[0];
    var bestDist = -1;
    floorTiles.forEach(function (t) {
      var d = dist[tileKey(t.x, t.y)] || 0;
      if (d > bestDist) {
        bestDist = d;
        gate = t;
      }
    });

    // Sun keys go to distant dead-ends, spread away from each other.
    var keyCandidates = deadEnds
      .filter(function (t) {
        return !(t.x === gate.x && t.y === gate.y) && !(t.x === start.x && t.y === start.y);
      })
      .sort(function (a, b) {
        return (dist[tileKey(b.x, b.y)] || 0) - (dist[tileKey(a.x, a.y)] || 0);
      });
    var keys = [];
    keyCandidates.forEach(function (t) {
      if (keys.length >= 3) return;
      var farEnough = keys.every(function (k) {
        return Math.abs(k.x - t.x) + Math.abs(k.y - t.y) >= 8;
      });
      if (farEnough) keys.push({ x: t.x, y: t.y, taken: false, seen: false });
    });
    var fallbackPool = rng.shuffle(floorTiles.slice());
    while (keys.length < 3 && fallbackPool.length > 0) {
      var t = fallbackPool.pop();
      var clash = keys.some(function (k) { return k.x === t.x && k.y === t.y; });
      if (!clash && !(t.x === gate.x && t.y === gate.y) && !(t.x === start.x && t.y === start.y)) {
        keys.push({ x: t.x, y: t.y, taken: false, seen: false });
      }
    }

    var reserved = {};
    reserved[tileKey(start.x, start.y)] = true;
    reserved[tileKey(gate.x, gate.y)] = true;
    keys.forEach(function (k) { reserved[tileKey(k.x, k.y)] = true; });

    var shuffled = rng.shuffle(floorTiles.slice());
    var gems = [];
    var torches = [];
    var puddles = [];
    shuffled.forEach(function (t) {
      var k = tileKey(t.x, t.y);
      if (reserved[k]) return;
      if (gems.length < level.gems && rng.chance(0.55)) {
        gems.push({ x: t.x, y: t.y, taken: false });
        reserved[k] = true;
        return;
      }
      if (torches.length < level.torches && rng.chance(0.3)) {
        torches.push({ x: t.x, y: t.y });
        reserved[k] = true;
        return;
      }
      if (level.palette === 'flooded' && rng.chance(0.22)) {
        puddles.push({ x: t.x, y: t.y });
      }
    });
    while (gems.length < level.gems && shuffled.length > 0) {
      var gt = shuffled.pop();
      if (!reserved[tileKey(gt.x, gt.y)]) {
        gems.push({ x: gt.x, y: gt.y, taken: false });
        reserved[tileKey(gt.x, gt.y)] = true;
      }
    }
    while (torches.length < level.torches && shuffled.length > 0) {
      var tt = shuffled.pop();
      if (!reserved[tileKey(tt.x, tt.y)]) {
        torches.push({ x: tt.x, y: tt.y });
        reserved[tileKey(tt.x, tt.y)] = true;
      }
    }

    // Sentinels wake far from the start so the opening is safe.
    var sentinelSpawns = floorTiles
      .filter(function (t) { return (dist[tileKey(t.x, t.y)] || 0) >= 14; })
      .sort(function (a, b) { return (dist[tileKey(b.x, b.y)] || 0) - (dist[tileKey(a.x, a.y)] || 0); });
    var sentinels = [];
    var spawnPool = rng.shuffle(sentinelSpawns.slice());
    [7, 4, 0].forEach(function (minSpread) {
      spawnPool.forEach(function (t) {
        if (sentinels.length >= level.sentinels) return;
        var already = sentinels.some(function (s) { return s.x === t.x && s.y === t.y; });
        var far = sentinels.every(function (s) {
          return Math.abs(s.x - t.x) + Math.abs(s.y - t.y) >= minSpread;
        });
        if (!already && far) sentinels.push({ x: t.x, y: t.y });
      });
    });

    return {
      start: start,
      gate: { x: gate.x, y: gate.y, seen: false },
      keys: keys,
      gems: gems,
      torches: torches,
      puddles: puddles,
      sentinelSpawns: sentinels
    };
  }

  var Maze = {
    DIRS: DIRS,
    tileKey: tileKey,
    generateMaze: generateMaze,
    isFloor: isFloor,
    floorNeighbors: floorNeighbors,
    computeDistances: computeDistances,
    findPath: findPath,
    hasLineOfSight: hasLineOfSight,
    placeFeatures: placeFeatures
  };
  global.LanternDeep = global.LanternDeep || {};
  global.LanternDeep.Maze = Maze;
  if (typeof module !== 'undefined' && module.exports) module.exports = Maze;
})(typeof window !== 'undefined' ? window : globalThis);
