// Game loop and screen wiring: title, playing, paused, won, failed, complete.
(function (global) {
  'use strict';

  var Config = global.LanternDeep.Config;
  var World = global.LanternDeep.World;
  var Render = global.LanternDeep.Render;
  var Input = global.LanternDeep.Input;
  var AudioBank = global.LanternDeep.AudioBank;
  var Shots = global.LanternDeep.Shots;

  var BEST_KEY = 'lantern-deep-best-times';

  function loadBestTimes() {
    try {
      var raw = global.localStorage.getItem(BEST_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      return {};
    }
  }

  function saveBestTime(levelId, seconds) {
    var best = loadBestTimes();
    if (!best[levelId] || seconds < best[levelId]) {
      best[levelId] = Math.round(seconds * 10) / 10;
      try {
        global.localStorage.setItem(BEST_KEY, JSON.stringify(best));
      } catch (err) {
        // Storage may be unavailable; the run still counts on screen.
      }
    }
    return best;
  }

  function startGame() {
    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d');
    Input.attach(canvas);

    var ui = {
      screen: 'title',
      time: 0,
      muted: false,
      revealMap: false,
      bestTimes: loadBestTimes(),
      totalScore: 0
    };
    var world = World.createWorld(1);
    var backdropWorld = World.createWorld(1);
    var lastSteps = 0;
    var lastTimestamp = null;

    function beginLevel(levelId) {
      world = World.createWorld(levelId);
      lastSteps = 0;
      ui.screen = 'playing';
      ui.revealMap = false;
      AudioBank.playStart();
    }

    function handleButton(id) {
      AudioBank.ensureContext();
      AudioBank.playClick();
      if (id === 'pause' || id === 'resume') {
        ui.screen = ui.screen === 'paused' ? 'playing' : 'paused';
      } else if (id === 'restart' || id === 'retry') {
        beginLevel(world.level.id);
      } else if (id === 'mute') {
        ui.muted = AudioBank.toggleMute();
      } else if (id === 'next') {
        ui.totalScore += world.score;
        beginLevel(Math.min(3, world.level.id + 1));
      } else if (id === 'finish') {
        ui.totalScore += world.score;
        ui.screen = 'complete';
      } else if (id === 'title') {
        ui.totalScore = 0;
        ui.bestTimes = loadBestTimes();
        backdropWorld = World.createWorld(1);
        ui.screen = 'title';
      } else if (id.indexOf('level') === 0) {
        ui.totalScore = 0;
        beginLevel(Number(id.slice(5)));
      }
    }

    function buttonAt(x, y) {
      for (var i = Render.buttons.length - 1; i >= 0; i--) {
        var b = Render.buttons[i];
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
      }
      return null;
    }

    function handlePressedKeys() {
      var pressed = Input.consumePressed();
      pressed.forEach(function (key) {
        AudioBank.ensureContext();
        if (key === 'm') ui.muted = AudioBank.toggleMute();
        if (ui.screen === 'title') {
          if (key === '1' || key === '2' || key === '3') {
            ui.totalScore = 0;
            beginLevel(Number(key));
          } else if (key === 'enter') {
            ui.totalScore = 0;
            beginLevel(1);
          }
        } else if (ui.screen === 'playing') {
          if (key === 'p' || key === 'escape') ui.screen = 'paused';
          else if (key === 'r') beginLevel(world.level.id);
        } else if (ui.screen === 'paused') {
          if (key === 'p' || key === 'escape' || key === 'enter') ui.screen = 'playing';
          else if (key === 'r') beginLevel(world.level.id);
        } else if (ui.screen === 'won') {
          if (key === 'enter') handleButton(world.level.id >= 3 ? 'finish' : 'next');
          else if (key === 'r') beginLevel(world.level.id);
        } else if (ui.screen === 'failed') {
          if (key === 'r' || key === 'enter') beginLevel(world.level.id);
        } else if (ui.screen === 'complete') {
          if (key === 'enter') handleButton('title');
        }
      });
    }

    function handleClick() {
      var click = Input.consumeClick();
      if (!click) return;
      AudioBank.ensureContext();
      var id = buttonAt(click.x, click.y);
      if (id) {
        handleButton(id);
        return;
      }
      if (ui.screen === 'playing' && click.x < Config.viewWidth) {
        var tile = Render.screenToTile(click.x, click.y);
        World.setAutoWalkTarget(world, tile.x, tile.y);
      }
    }

    function frame(timestamp) {
      if (lastTimestamp === null) lastTimestamp = timestamp;
      var dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;
      ui.time += dt;

      handlePressedKeys();
      handleClick();

      if (ui.screen === 'playing') {
        World.updateWorld(world, dt, Input.movementVector());
        if (world.steps !== lastSteps) {
          lastSteps = world.steps;
          AudioBank.playStep();
        }
        world.events.forEach(function (name) { AudioBank.playEvent(name); });
        if (world.status === 'won') {
          ui.bestTimes = saveBestTime(world.level.id, world.timerSeconds);
          ui.screen = 'won';
          ui.revealMap = true;
        } else if (world.status === 'failed') {
          ui.screen = 'failed';
        }
      } else if (ui.screen === 'won' || ui.screen === 'failed' || ui.screen === 'complete') {
        World.updateWorld(world, dt, { dx: 0, dy: 0, sprint: false });
      }

      global.__game.world = world;
      global.__game.ui = ui;
      if (ui.screen === 'title') {
        backdropWorld.player.px += dt * 0.35;
        if (backdropWorld.player.px > backdropWorld.maze.width - 4) backdropWorld.player.px = 2;
        Render.drawTitle(ctx, backdropWorld, ui);
      } else {
        Render.drawGame(ctx, world, ui);
      }
      global.requestAnimationFrame(frame);
    }

    var params = new URLSearchParams(global.location.search);
    var shotName = params.get('shot');
    if (shotName) {
      var staged = Shots.stageShot(shotName);
      world = staged.world;
      backdropWorld = staged.world;
      ui.screen = staged.screen;
      ui.revealMap = !!staged.revealMap;
      if (staged.bestTimes) ui.bestTimes = staged.bestTimes;
      if (staged.totalScore) ui.totalScore = staged.totalScore;
      ui.time = 3.7;
      if (ui.screen === 'title') Render.drawTitle(ctx, backdropWorld, ui);
      else Render.drawGame(ctx, world, ui);
      global.__shotReady = true;
      global.__game = { world: world, ui: ui };
      return;
    }

    global.__game = { world: world, ui: ui };
    global.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startGame);
  } else {
    startGame();
  }
})(typeof window !== 'undefined' ? window : globalThis);
