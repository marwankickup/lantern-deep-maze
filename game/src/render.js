// Rendering: maze viewport with camera, actors, lantern light, HUD panel,
// minimap and every screen (title, pause, win, fail, game complete).
(function (global) {
  'use strict';

  var Config = global.LanternDeep.Config;
  var Maze = global.LanternDeep.Maze;
  var World = global.LanternDeep.World;
  var Random = global.LanternDeep.Random;

  var PALETTES = {
    verdant: {
      sky: '#1c2b1e', floorA: '#7fae5f', floorB: '#74a355', floorTrail: '#93c273',
      wall: '#2e5d33', wallTop: '#47804c', wallDark: '#22492a', accent: '#ffd34d'
    },
    flooded: {
      sky: '#16262e', floorA: '#8a9a7b', floorB: '#7d8f6f', floorTrail: '#a3b58c',
      wall: '#3d5a5e', wallTop: '#5d858a', wallDark: '#2c4347', accent: '#ffd34d'
    },
    deep: {
      sky: '#1a1c2e', floorA: '#6f7a5e', floorB: '#646f54', floorTrail: '#88936e',
      wall: '#3a3f63', wallTop: '#565e8f', wallDark: '#2a2e4a', accent: '#ffd34d'
    }
  };

  var Render = {
    buttons: [],
    cameraX: 0,
    cameraY: 0,

    paletteFor: function (world) {
      return PALETTES[world.level.palette] || PALETTES.verdant;
    },

    computeCamera: function (world) {
      var ts = Config.tileSize;
      var mazePixelWidth = world.maze.width * ts;
      var mazePixelHeight = world.maze.height * ts;
      var focusX = (world.player.px + 0.5) * ts;
      var focusY = (world.player.py + 0.5) * ts;
      var camX = focusX - Config.viewWidth / 2;
      var camY = focusY - Config.canvasHeight / 2;
      camX = Math.max(0, Math.min(camX, Math.max(0, mazePixelWidth - Config.viewWidth)));
      camY = Math.max(0, Math.min(camY, Math.max(0, mazePixelHeight - Config.canvasHeight)));
      if (mazePixelWidth < Config.viewWidth) camX = (mazePixelWidth - Config.viewWidth) / 2;
      if (mazePixelHeight < Config.canvasHeight) camY = (mazePixelHeight - Config.canvasHeight) / 2;
      this.cameraX = camX;
      this.cameraY = camY;
      return { x: camX, y: camY };
    },

    tileToScreen: function (tx, ty) {
      var ts = Config.tileSize;
      return { x: tx * ts - this.cameraX, y: ty * ts - this.cameraY };
    },

    screenToTile: function (sx, sy) {
      var ts = Config.tileSize;
      return {
        x: Math.floor((sx + this.cameraX) / ts),
        y: Math.floor((sy + this.cameraY) / ts)
      };
    },

    drawGame: function (ctx, world, ui) {
      this.buttons = [];
      var palette = this.paletteFor(world);
      ctx.fillStyle = palette.sky;
      ctx.fillRect(0, 0, Config.canvasWidth, Config.canvasHeight);
      this.computeCamera(world);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, Config.viewWidth, Config.canvasHeight);
      ctx.clip();
      this.drawMazeTiles(ctx, world, palette);
      this.drawAutoPathDots(ctx, world);
      this.drawGate(ctx, world);
      this.drawTorches(ctx, world, ui.time);
      this.drawGems(ctx, world, ui.time);
      this.drawKeys(ctx, world, ui.time);
      this.drawSentinels(ctx, world, ui.time);
      this.drawPlayer(ctx, world, ui.time);
      this.drawParticles(ctx, world);
      this.drawFloaters(ctx, world);
      this.drawLanternGlow(ctx, world);
      ctx.restore();
      this.drawHudPanel(ctx, world, ui);
      if (ui.screen === 'paused') this.drawPauseOverlay(ctx, world);
      if (ui.screen === 'won') this.drawWinOverlay(ctx, world, ui);
      if (ui.screen === 'failed') this.drawFailOverlay(ctx, world);
      if (ui.screen === 'complete') this.drawCompleteOverlay(ctx, world, ui);
    },

    drawMazeTiles: function (ctx, world, palette, viewWidthOverride) {
      var ts = Config.tileSize;
      var viewW = viewWidthOverride || Config.viewWidth;
      var startX = Math.max(0, Math.floor(this.cameraX / ts) - 1);
      var startY = Math.max(0, Math.floor(this.cameraY / ts) - 1);
      var endX = Math.min(world.maze.width - 1, Math.ceil((this.cameraX + viewW) / ts) + 1);
      var endY = Math.min(world.maze.height - 1, Math.ceil((this.cameraY + Config.canvasHeight) / ts) + 1);
      var puddleSet = {};
      world.puddles.forEach(function (p) { puddleSet[Maze.tileKey(p.x, p.y)] = true; });
      for (var y = startY; y <= endY; y++) {
        for (var x = startX; x <= endX; x++) {
          var pos = this.tileToScreen(x, y);
          var shade = Random.hashTile(x, y, world.seed);
          if (Maze.isFloor(world.maze, x, y)) {
            var visited = world.visited[Maze.tileKey(x, y)];
            ctx.fillStyle = visited ? palette.floorTrail : ((x + y) % 2 === 0 ? palette.floorA : palette.floorB);
            ctx.fillRect(pos.x, pos.y, ts, ts);
            if (shade > 0.72) {
              ctx.fillStyle = 'rgba(255,255,255,0.08)';
              ctx.fillRect(pos.x + 6 + shade * 20, pos.y + 8 + shade * 16, 7, 4);
            }
            if (puddleSet[Maze.tileKey(x, y)]) this.drawPuddle(ctx, pos.x, pos.y, shade);
          } else {
            ctx.fillStyle = palette.wall;
            ctx.fillRect(pos.x, pos.y, ts, ts);
            ctx.fillStyle = palette.wallTop;
            ctx.fillRect(pos.x, pos.y, ts, 9);
            ctx.fillStyle = palette.wallDark;
            ctx.fillRect(pos.x, pos.y + ts - 6, ts, 6);
            if (shade > 0.55) {
              ctx.fillStyle = 'rgba(0,0,0,0.16)';
              ctx.beginPath();
              ctx.arc(pos.x + 8 + shade * 26, pos.y + 14 + shade * 18, 5 + shade * 4, 0, Math.PI * 2);
              ctx.fill();
            }
            if (shade > 0.8) {
              ctx.fillStyle = 'rgba(190,255,170,0.35)';
              ctx.fillRect(pos.x + 4 + shade * 24, pos.y + 3, 6, 4);
            }
          }
        }
      }
    },

    drawPuddle: function (ctx, x, y, shade) {
      var ts = Config.tileSize;
      ctx.fillStyle = 'rgba(90,170,220,0.55)';
      ctx.beginPath();
      ctx.ellipse(x + ts / 2, y + ts / 2 + 3, 15 + shade * 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220,245,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(x + ts / 2 - 4, y + ts / 2, 6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    },

    drawAutoPathDots: function (ctx, world) {
      if (!world.autoPath || world.autoPath.length === 0) return;
      var ts = Config.tileSize;
      ctx.fillStyle = 'rgba(255,240,170,0.9)';
      world.autoPath.forEach(function (tile, i) {
        var pos = Render.tileToScreen(tile.x, tile.y);
        ctx.beginPath();
        ctx.arc(pos.x + ts / 2, pos.y + ts / 2, i === world.autoPath.length - 1 ? 6 : 3.4, 0, Math.PI * 2);
        ctx.fill();
      });
    },

    drawGate: function (ctx, world) {
      var ts = Config.tileSize;
      var pos = this.tileToScreen(world.gate.x, world.gate.y);
      var cx = pos.x + ts / 2;
      var cy = pos.y + ts / 2;
      var glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 70);
      glow.addColorStop(0, world.gateOpen ? 'rgba(255,215,80,0.75)' : 'rgba(255,200,90,0.35)');
      glow.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 70, cy - 70, 140, 140);
      ctx.fillStyle = '#8a6a1f';
      ctx.fillRect(pos.x + 4, pos.y + 2, ts - 8, ts - 2);
      ctx.fillStyle = world.gateOpen ? '#ffe98a' : '#c9a227';
      ctx.fillRect(pos.x + 8, pos.y + 6, ts - 16, ts - 8);
      ctx.fillStyle = '#7a5a14';
      ctx.fillRect(pos.x + ts / 2 - 2, pos.y + 6, 4, ts - 8);
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = world.gateOpen ? '#fff6c9' : '#5e450e';
      ctx.fill();
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3c4';
      ctx.fillText(world.gateOpen ? 'EXIT' : 'EXIT ' + world.keysCollected + '/3', cx, pos.y - 4);
    },

    drawTorches: function (ctx, world, time) {
      var ts = Config.tileSize;
      world.torches.forEach(function (torch, i) {
        var pos = Render.tileToScreen(torch.x, torch.y);
        var cx = pos.x + ts / 2;
        var cy = pos.y + ts / 2;
        var flicker = 1 + Math.sin(time * 9 + i * 1.7) * 0.12;
        var glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 56 * flicker);
        glow.addColorStop(0, 'rgba(255,190,90,0.5)');
        glow.addColorStop(1, 'rgba(255,160,60,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx - 60, cy - 60, 120, 120);
        ctx.fillStyle = '#6b4a22';
        ctx.fillRect(cx - 2, cy + 2, 4, 12);
        ctx.fillStyle = '#ff9d2e';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 2, 5 * flicker, 8 * flicker, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe27a';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 1, 2.6, 4.4, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    },

    drawGems: function (ctx, world, time) {
      var ts = Config.tileSize;
      world.gems.forEach(function (gem, i) {
        if (gem.taken) return;
        var pos = Render.tileToScreen(gem.x, gem.y);
        var cx = pos.x + ts / 2;
        var cy = pos.y + ts / 2 + Math.sin(time * 3 + i) * 2;
        ctx.fillStyle = '#57d7f2';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 9);
        ctx.lineTo(cx + 7, cy);
        ctx.lineTo(cx, cy + 9);
        ctx.lineTo(cx - 7, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d9fbff';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 9);
        ctx.lineTo(cx + 7, cy);
        ctx.lineTo(cx, cy);
        ctx.closePath();
        ctx.fill();
      });
    },

    drawKeys: function (ctx, world, time) {
      var ts = Config.tileSize;
      world.keys.forEach(function (key, i) {
        if (key.taken) return;
        var pos = Render.tileToScreen(key.x, key.y);
        var cx = pos.x + ts / 2;
        var cy = pos.y + ts / 2 + Math.sin(time * 2.6 + i * 2.1) * 3;
        var glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
        glow.addColorStop(0, 'rgba(255,220,90,0.8)');
        glow.addColorStop(1, 'rgba(255,220,90,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx - 34, cy - 34, 68, 68);
        ctx.strokeStyle = '#ffd34d';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx - 5, cy, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 1, cy);
        ctx.lineTo(cx + 13, cy);
        ctx.moveTo(cx + 9, cy);
        ctx.lineTo(cx + 9, cy + 6);
        ctx.moveTo(cx + 13, cy);
        ctx.lineTo(cx + 13, cy + 5);
        ctx.stroke();
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff3c4';
        ctx.fillText('SUN KEY', cx, pos.y - 3);
      });
    },

    drawPlayer: function (ctx, world, time) {
      var ts = Config.tileSize;
      var p = world.player;
      var pos = this.tileToScreen(p.px, p.py);
      var cx = pos.x + ts / 2;
      var bob = p.movingTo ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(time * 2) * 1;
      var cy = pos.y + ts / 2 - bob;
      var blink = world.invulnerableTimer > 0 && Math.floor(time * 12) % 2 === 0;
      ctx.save();
      if (blink) ctx.globalAlpha = 0.45;
      ctx.translate(cx, cy);
      ctx.scale(1.28, 1.28);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, pos.y + ts - 7, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,190,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, pos.y + ts - 7, 13.5, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      var flip = p.facing === 'west' ? -1 : 1;
      ctx.fillStyle = '#31456e';
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 13);
      ctx.lineTo(cx + 10, cy + 13);
      ctx.lineTo(cx + 7, cy - 4);
      ctx.lineTo(cx - 7, cy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2c99a';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22335a';
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 9, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 9, cy - 11, 18, 3);
      ctx.fillStyle = '#1c1c22';
      var eyeOffset = p.facing === 'north' ? 0 : flip * 2.4;
      ctx.fillRect(cx - 3.4 + eyeOffset, cy - 8.5, 2, 2.4);
      ctx.fillRect(cx + 1.6 + eyeOffset, cy - 8.5, 2, 2.4);
      var lanternX = cx + flip * 13;
      var lanternY = cy + 4;
      ctx.strokeStyle = '#8a6a1f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + flip * 7, cy + 1);
      ctx.lineTo(lanternX, lanternY - 4);
      ctx.stroke();
      ctx.fillStyle = '#5e450e';
      ctx.fillRect(lanternX - 4, lanternY - 4, 8, 11);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(lanternX - 2.4, lanternY - 2, 4.8, 7);
      ctx.restore();
    },

    drawSentinels: function (ctx, world, time) {
      var ts = Config.tileSize;
      world.sentinels.forEach(function (sentinel) {
        var pos = Render.tileToScreen(sentinel.px, sentinel.py);
        var cx = pos.x + ts / 2;
        var cy = pos.y + ts / 2 + Math.sin(time * 5 + sentinel.phase) * 2;
        var chasing = sentinel.mode === 'chase';
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(cx, pos.y + ts - 6, 13, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = chasing ? '#4a1830' : '#2c2033';
        ctx.beginPath();
        for (var i = 0; i < 9; i++) {
          var angle = (i / 9) * Math.PI * 2 + Math.sin(time * 2 + sentinel.phase) * 0.15;
          var radius = i % 2 === 0 ? 16 : 10.5;
          var px = cx + Math.cos(angle) * radius;
          var py = cy + Math.sin(angle) * radius * 0.9;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = chasing ? '#ff5a4d' : '#ffb84d';
        ctx.beginPath();
        ctx.arc(cx - 4.6, cy - 2, 2.6, 0, Math.PI * 2);
        ctx.arc(cx + 4.6, cy - 2, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = chasing ? '#ff8a7a' : '#c9b8d9';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy + 5);
        ctx.lineTo(cx - 2, cy + 8);
        ctx.lineTo(cx + 1, cy + 5);
        ctx.lineTo(cx + 4, cy + 8);
        ctx.stroke();
        if (chasing) {
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ff8a7a';
          ctx.fillText('!', cx, pos.y + 6);
        }
      });
    },

    drawParticles: function (ctx, world) {
      var ts = Config.tileSize;
      world.particles.forEach(function (particle) {
        var pos = Render.tileToScreen(particle.x, particle.y);
        ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(pos.x + ts / 2, pos.y + ts / 2, particle.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    },

    drawFloaters: function (ctx, world) {
      var ts = Config.tileSize;
      ctx.textAlign = 'center';
      world.floaters.forEach(function (floater) {
        var pos = Render.tileToScreen(floater.x, floater.y);
        ctx.globalAlpha = Math.max(0, 1 - floater.age / floater.life);
        ctx.font = 'bold 17px sans-serif';
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillText(floater.text, pos.x + ts / 2 + 1, pos.y + ts / 2 + 1);
        ctx.fillStyle = floater.color;
        ctx.fillText(floater.text, pos.x + ts / 2, pos.y + ts / 2);
      });
      ctx.globalAlpha = 1;
    },

    drawLanternGlow: function (ctx, world) {
      var ts = Config.tileSize;
      var pos = this.tileToScreen(world.player.px, world.player.py);
      var cx = pos.x + ts / 2;
      var cy = pos.y + ts / 2;
      var glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190);
      glow.addColorStop(0, 'rgba(255,220,130,0.20)');
      glow.addColorStop(0.55, 'rgba(255,200,100,0.07)');
      glow.addColorStop(1, 'rgba(10,10,30,0.20)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, Config.viewWidth, Config.canvasHeight);
    },

    drawKeyIcon: function (ctx, x, y, filled) {
      ctx.save();
      ctx.strokeStyle = filled ? '#ffd34d' : '#6b6f7d';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 6, y);
      ctx.lineTo(x + 18, y);
      ctx.moveTo(x + 14, y);
      ctx.lineTo(x + 14, y + 5);
      ctx.stroke();
      ctx.restore();
    },

    drawHeartIcon: function (ctx, x, y, filled) {
      ctx.save();
      ctx.fillStyle = filled ? '#ff5a6e' : '#4a4d5c';
      ctx.beginPath();
      ctx.moveTo(x, y + 7);
      ctx.bezierCurveTo(x - 11, y - 3, x - 5, y - 11, x, y - 5);
      ctx.bezierCurveTo(x + 5, y - 11, x + 11, y - 3, x, y + 7);
      ctx.fill();
      ctx.restore();
    },

    drawGemIcon: function (ctx, x, y) {
      ctx.save();
      ctx.fillStyle = '#57d7f2';
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + 6.5, y);
      ctx.lineTo(x, y + 8);
      ctx.lineTo(x - 6.5, y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    drawHudPanel: function (ctx, world, ui) {
      var x = Config.hudX;
      var w = Config.hudWidth;
      ctx.fillStyle = '#141a26';
      ctx.fillRect(x, 0, w, Config.canvasHeight);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(x, 0, 4, Config.canvasHeight);
      var innerX = x + 18;
      var innerW = w - 36;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 27px sans-serif';
      ctx.fillText('LANTERN DEEP', innerX, 36);
      ctx.fillStyle = '#cfe3ff';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('Level ' + world.level.id + ': ' + world.level.name, innerX, 62);

      ctx.fillStyle = '#8fa3c4';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('TIME', innerX, 88);
      ctx.fillText('STEPS', innerX + 150, 88);
      ctx.fillText('SCORE', innerX + 255, 88);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px sans-serif';
      ctx.fillText(World.formatTime(world.timerSeconds), innerX, 126);
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(String(world.steps), innerX + 150, 122);
      ctx.fillText(String(world.score), innerX + 255, 122);

      ctx.font = 'bold 14px sans-serif';
      ctx.fillStyle = '#8fa3c4';
      ctx.fillText('SUN KEYS', innerX, 156);
      for (var k = 0; k < 3; k++) {
        this.drawKeyIcon(ctx, innerX + 12 + k * 46, 178, k < world.keysCollected);
      }
      ctx.fillText('GEMS', innerX + 160, 156);
      this.drawGemIcon(ctx, innerX + 170, 176);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(world.gemsCollected + '/' + world.gems.length, innerX + 184, 183);
      ctx.fillStyle = '#8fa3c4';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('HEARTS', innerX + 262, 156);
      for (var h = 0; h < 3; h++) {
        this.drawHeartIcon(ctx, innerX + 274 + h * 30, 177, h < world.hearts);
      }

      ctx.fillStyle = '#8fa3c4';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('STAMINA (SHIFT = SPRINT)', innerX, 208);
      ctx.fillStyle = '#2a3247';
      ctx.fillRect(innerX, 216, innerW, 14);
      ctx.fillStyle = world.stamina > 25 ? '#7fe07a' : '#ffb84d';
      ctx.fillRect(innerX, 216, innerW * (world.stamina / Config.staminaMax), 14);
      ctx.strokeStyle = '#46536e';
      ctx.strokeRect(innerX, 216, innerW, 14);

      ctx.fillStyle = '#1e2a3f';
      ctx.fillRect(innerX, 242, innerW, 52);
      ctx.strokeStyle = '#ffd34d';
      ctx.strokeRect(innerX, 242, innerW, 52);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 16px sans-serif';
      var objective;
      var objectiveSub;
      if (world.status === 'won') {
        objective = 'Level complete — you escaped!';
        objectiveSub = 'Final score ' + world.score + '  ·  Map explored: ' + World.exploredPercent(world) + '%';
      } else if (world.status === 'failed') {
        objective = 'Run failed — the sentinels got you.';
        objectiveSub = 'Press R to try the level again.';
      } else if (world.gateOpen) {
        objective = 'Gate open! Reach the golden EXIT.';
        objectiveSub = 'Follow the gold marker on the map.';
      } else {
        objective = 'Find 3 sun keys, then reach the golden gate.';
        objectiveSub = 'Keys left: ' + (3 - world.keysCollected) + '  ·  Map explored: ' + World.exploredPercent(world) + '%';
      }
      ctx.fillText(objective, innerX + 10, 264);
      ctx.fillStyle = '#a9bddd';
      ctx.font = '14px sans-serif';
      ctx.fillText(objectiveSub, innerX + 10, 285);

      ctx.fillStyle = '#8fa3c4';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('MAP — FILLS IN AS YOU EXPLORE', innerX, 318);
      this.drawMinimap(ctx, world, innerX, 326, innerW, 218, ui.revealMap);

      ctx.fillStyle = '#a9bddd';
      ctx.font = '13px sans-serif';
      ctx.fillText('You: white dot · Key: gold · Gate: gold square', innerX, 562);
      ctx.fillText('Thorn sentinel: red dot — keep away!', innerX, 580);

      this.drawHudButton(ctx, 'pause', innerX, 594, 112, 34, ui.screen === 'paused' ? 'RESUME' : 'PAUSE (P)');
      this.drawHudButton(ctx, 'restart', innerX + 122, 594, 112, 34, 'RESTART (R)');
      this.drawHudButton(ctx, 'mute', innerX + 244, 594, 120, 34, ui.muted ? 'UNMUTE (M)' : 'MUTE (M)');

      ctx.fillStyle = '#7d90b3';
      ctx.font = '13px sans-serif';
      ctx.fillText('Move: WASD / arrows · Click a tile to auto-walk', innerX, 652);
      ctx.fillText('Sprint: Shift · Pause: P · Restart: R · Mute: M', innerX, 672);
      ctx.fillText('Avoid thorn sentinels. Torches reveal more map.', innerX, 692);
    },

    drawHudButton: function (ctx, id, x, y, w, h, label) {
      ctx.fillStyle = '#26334d';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#5b719c';
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = '#eaf1ff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, y + h / 2 + 5);
      ctx.textAlign = 'left';
      this.buttons.push({ id: id, x: x, y: y, w: w, h: h });
    },

    drawMinimap: function (ctx, world, x, y, w, h, revealAll) {
      ctx.fillStyle = '#0b0f18';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#46536e';
      ctx.strokeRect(x, y, w, h);
      var cellW = w / world.maze.width;
      var cellH = h / world.maze.height;
      var cell = Math.min(cellW, cellH);
      var mapW = cell * world.maze.width;
      var mapH = cell * world.maze.height;
      var ox = x + (w - mapW) / 2;
      var oy = y + (h - mapH) / 2;
      for (var ty = 0; ty < world.maze.height; ty++) {
        for (var tx = 0; tx < world.maze.width; tx++) {
          var explored = revealAll || world.explored[Maze.tileKey(tx, ty)];
          if (!explored) continue;
          ctx.fillStyle = Maze.isFloor(world.maze, tx, ty) ? '#9db98a' : '#33503a';
          ctx.fillRect(ox + tx * cell, oy + ty * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
      world.keys.forEach(function (key) {
        if (key.taken || (!key.seen && !revealAll)) return;
        ctx.fillStyle = '#ffd34d';
        ctx.beginPath();
        ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, Math.max(3, cell * 0.42), 0, Math.PI * 2);
        ctx.fill();
      });
      if (world.gate.seen || revealAll) {
        ctx.fillStyle = '#ffe98a';
        ctx.strokeStyle = '#8a6a1f';
        var gx = ox + world.gate.x * cell;
        var gy = oy + world.gate.y * cell;
        ctx.fillRect(gx - 1, gy - 1, cell + 2, cell + 2);
        ctx.strokeRect(gx - 1, gy - 1, cell + 2, cell + 2);
      }
      world.sentinels.forEach(function (sentinel) {
        if (!revealAll && !world.explored[Maze.tileKey(sentinel.x, sentinel.y)]) return;
        ctx.fillStyle = '#ff5a4d';
        ctx.beginPath();
        ctx.arc(ox + (sentinel.px + 0.5) * cell, oy + (sentinel.py + 0.5) * cell, Math.max(2.6, cell * 0.36), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox + (world.player.px + 0.5) * cell, oy + (world.player.py + 0.5) * cell, Math.max(3.4, cell * 0.46), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    },

    drawPanel: function (ctx, x, y, w, h, title) {
      ctx.fillStyle = 'rgba(10,14,24,0.88)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#ffd34d';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, x + w / 2, y + 52);
      ctx.textAlign = 'left';
    },

    drawBigButton: function (ctx, id, x, y, w, h, label, primary) {
      ctx.fillStyle = primary ? '#c9a227' : '#26334d';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = primary ? '#ffe98a' : '#5b719c';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = primary ? '#241a04' : '#eaf1ff';
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, y + h / 2 + 7);
      ctx.textAlign = 'left';
      this.buttons.push({ id: id, x: x, y: y, w: w, h: h });
    },

    drawStars: function (ctx, cx, y, stars) {
      for (var i = 0; i < 3; i++) {
        var x = cx + (i - 1) * 64;
        ctx.fillStyle = i < stars ? '#ffd34d' : '#3a4152';
        ctx.beginPath();
        for (var p = 0; p < 10; p++) {
          var angle = -Math.PI / 2 + p * Math.PI / 5;
          var radius = p % 2 === 0 ? 24 : 10;
          var px = x + Math.cos(angle) * radius;
          var py = y + Math.sin(angle) * radius;
          if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    },

    drawPauseOverlay: function (ctx, world) {
      ctx.fillStyle = 'rgba(5,8,16,0.55)';
      ctx.fillRect(0, 0, Config.viewWidth, Config.canvasHeight);
      this.drawPanel(ctx, 190, 220, 500, 280, 'PAUSED');
      ctx.fillStyle = '#eaf1ff';
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('The lantern waits. Your run is safe.', 440, 310);
      ctx.fillText('Time ' + World.formatTime(world.timerSeconds) + ' · Steps ' + world.steps + ' · Score ' + world.score, 440, 340);
      ctx.textAlign = 'left';
      this.drawBigButton(ctx, 'resume', 290, 370, 300, 50, 'RESUME (P)', true);
      this.drawBigButton(ctx, 'restart', 290, 432, 300, 50, 'RESTART LEVEL (R)', false);
    },

    drawWinOverlay: function (ctx, world, ui) {
      var result = world.result || {};
      ctx.fillStyle = 'rgba(5,8,16,0.45)';
      ctx.fillRect(0, 0, Config.viewWidth, Config.canvasHeight);
      this.drawPanel(ctx, 70, 84, 740, 552, 'LEVEL COMPLETE!');
      this.drawStars(ctx, 440, 176, result.stars || 1);
      ctx.fillStyle = '#eaf1ff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.level.name + ' cleared — the gate swings wide.', 440, 222);
      ctx.textAlign = 'left';
      var rows = [
        ['Time', World.formatTime(result.timeSeconds || 0)],
        ['Steps', String(result.steps || 0)],
        ['Gems', (result.gems || 0) + ' / ' + (result.gemsTotal || 0)],
        ['Hearts left', String(result.heartsLeft || 0)],
        ['Map explored', (result.exploredPercent || 0) + '%'],
        ['Time bonus', '+' + (result.timeBonus || 0)],
        ['Heart bonus', '+' + (result.heartBonus || 0)],
        ['FINAL SCORE', String(result.score || 0)]
      ];
      ctx.font = '19px sans-serif';
      rows.forEach(function (row, i) {
        var y = 262 + i * 30;
        ctx.fillStyle = i === rows.length - 1 ? '#ffd34d' : '#a9bddd';
        ctx.fillText(row[0], 150, y);
        ctx.fillStyle = i === rows.length - 1 ? '#ffd34d' : '#ffffff';
        ctx.font = i === rows.length - 1 ? 'bold 22px sans-serif' : '19px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(row[1], 730, y);
        ctx.textAlign = 'left';
        ctx.font = '19px sans-serif';
      });
      var isLast = world.level.id >= 3;
      this.drawBigButton(ctx, isLast ? 'finish' : 'next', 150, 520, 280, 54, isLast ? 'FINISH THE DESCENT' : 'NEXT LEVEL →', true);
      this.drawBigButton(ctx, 'title', 450, 520, 280, 54, 'TITLE SCREEN', false);
    },

    drawFailOverlay: function (ctx, world) {
      ctx.fillStyle = 'rgba(16,5,8,0.55)';
      ctx.fillRect(0, 0, Config.viewWidth, Config.canvasHeight);
      this.drawPanel(ctx, 140, 170, 600, 380, 'THE LANTERN GOES OUT');
      ctx.fillStyle = '#eaf1ff';
      ctx.font = '19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('The thorn sentinels caught you in ' + world.level.name + '.', 440, 262);
      ctx.fillText('Time ' + World.formatTime(world.timerSeconds) + ' · Steps ' + world.steps, 440, 296);
      ctx.fillText('Sun keys ' + world.keysCollected + '/3 · Gems ' + world.gemsCollected + '/' + world.gems.length + ' · Score ' + world.score, 440, 326);
      ctx.fillText('Tip: sprint past sentinels, or click a tile to route around them.', 440, 362);
      ctx.textAlign = 'left';
      this.drawBigButton(ctx, 'retry', 240, 396, 400, 54, 'TRY AGAIN (R)', true);
      this.drawBigButton(ctx, 'title', 240, 462, 400, 54, 'TITLE SCREEN', false);
    },

    drawCompleteOverlay: function (ctx, world, ui) {
      ctx.fillStyle = 'rgba(5,8,16,0.5)';
      ctx.fillRect(0, 0, Config.viewWidth, Config.canvasHeight);
      this.drawPanel(ctx, 90, 120, 700, 480, 'YOU ESCAPED THE DEEP!');
      this.drawStars(ctx, 440, 216, 3);
      ctx.fillStyle = '#eaf1ff';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('All three sunken mazes cleared. Dawn breaks over the garden.', 440, 272);
      ctx.font = 'bold 24px sans-serif';
      ctx.fillStyle = '#ffd34d';
      ctx.fillText('TOTAL SCORE: ' + (ui.totalScore || world.score), 440, 320);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#a9bddd';
      var bests = ui.bestTimes || {};
      Config.levels.forEach(function (level, i) {
        var best = bests[level.id];
        ctx.fillText(level.name + ' best: ' + (best ? World.formatTime(best) : '—'), 440, 362 + i * 30);
      });
      ctx.textAlign = 'left';
      this.drawBigButton(ctx, 'title', 290, 470, 300, 54, 'BACK TO TITLE', true);
    },

    drawTitle: function (ctx, backdropWorld, ui) {
      this.buttons = [];
      ctx.fillStyle = '#101826';
      ctx.fillRect(0, 0, Config.canvasWidth, Config.canvasHeight);
      this.computeCamera(backdropWorld);
      ctx.save();
      ctx.globalAlpha = 0.55;
      this.drawMazeTiles(ctx, backdropWorld, this.paletteFor(backdropWorld), Config.canvasWidth);
      this.drawGate(ctx, backdropWorld);
      this.drawTorches(ctx, backdropWorld, ui.time);
      this.drawGems(ctx, backdropWorld, ui.time);
      this.drawKeys(ctx, backdropWorld, ui.time);
      this.drawSentinels(ctx, backdropWorld, ui.time);
      this.drawPlayer(ctx, backdropWorld, ui.time);
      ctx.restore();
      ctx.fillStyle = 'rgba(8,12,22,0.62)';
      ctx.fillRect(0, 0, Config.canvasWidth, Config.canvasHeight);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 74px sans-serif';
      ctx.fillText('LANTERN DEEP', 640, 108);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('THE SUNKEN MAZE', 640, 146);
      ctx.fillStyle = '#cfe3ff';
      ctx.font = '19px sans-serif';
      ctx.fillText('Find 3 sun keys in each maze, dodge the thorn sentinels, and escape through the golden gate.', 640, 180);
      ctx.textAlign = 'left';

      Config.levels.forEach(function (level, i) {
        var x = 90 + i * 385;
        var y = 216;
        var w = 345;
        var h = 210;
        ctx.fillStyle = 'rgba(20,28,44,0.95)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#ffd34d';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#ffd34d';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText('LEVEL ' + level.id, x + 20, y + 34);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 27px sans-serif';
        ctx.fillText(level.name, x + 20, y + 68);
        ctx.fillStyle = '#a9bddd';
        ctx.font = '16px sans-serif';
        ctx.fillText('Maze ' + level.cols + ' × ' + level.rows + ' · Sentinels ' + level.sentinels, x + 20, y + 98);
        ctx.fillText('Par time ' + World.formatTime(level.parSeconds), x + 20, y + 124);
        var best = ui.bestTimes && ui.bestTimes[level.id];
        ctx.fillStyle = '#ffe9a8';
        ctx.font = 'bold 17px sans-serif';
        ctx.fillText(best ? 'Best: ' + World.formatTime(best) : 'Best: not cleared yet', x + 20, y + 154);
        Render.drawBigButton(ctx, 'level' + level.id, x + 20, y + 166, w - 40, 36, 'PLAY  (press ' + level.id + ')', i === 0);
      });

      ctx.fillStyle = 'rgba(20,28,44,0.95)';
      ctx.fillRect(90, 452, 1100, 196);
      ctx.strokeStyle = '#5b719c';
      ctx.strokeRect(90, 452, 1100, 196);
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 21px sans-serif';
      ctx.fillText('HOW TO PLAY', 120, 488);
      ctx.fillStyle = '#eaf1ff';
      ctx.font = '17px sans-serif';
      var lines = [
        'Move with WASD or arrow keys (hold to keep walking). Hold Shift to sprint — watch your stamina.',
        'Click any floor tile and your explorer auto-walks there along the dotted path.',
        'Collect all 3 SUN KEYS to unlock the golden EXIT gate. Gems are worth 100, keys 250.',
        'The map on the right fills in as your lantern reveals tiles. Torches reveal extra ground.',
        'Thorn sentinels chase when they see you. A touch costs 1 heart — you have 3. P pause · R restart · M mute.'
      ];
      lines.forEach(function (line, i) {
        ctx.fillText(line, 120, 520 + i * 26);
      });
      ctx.fillStyle = '#8fa3c4';
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press 1, 2 or 3 — or click a level card — to begin. Enter starts Level 1.', 640, 682);
      ctx.textAlign = 'left';
    }
  };

  global.LanternDeep = global.LanternDeep || {};
  global.LanternDeep.Render = Render;
})(typeof window !== 'undefined' ? window : globalThis);
