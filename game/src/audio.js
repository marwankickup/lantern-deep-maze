// WebAudio synth sound effects: no audio files, everything is generated.
(function (global) {
  'use strict';

  var AudioBank = {
    context: null,
    muted: false,
    stepFlip: false,

    ensureContext: function () {
      if (this.context) {
        if (this.context.state === 'suspended') this.context.resume();
        return this.context;
      }
      var Ctor = global.AudioContext || global.webkitAudioContext;
      if (!Ctor) return null;
      this.context = new Ctor();
      return this.context;
    },

    toggleMute: function () {
      this.muted = !this.muted;
      return this.muted;
    },

    playTone: function (frequency, seconds, type, volume, delay, slideTo) {
      var ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      var start = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume || 0.12, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + seconds + 0.05);
    },

    playStep: function () {
      this.stepFlip = !this.stepFlip;
      this.playTone(this.stepFlip ? 180 : 150, 0.05, 'triangle', 0.035);
    },
    playGem: function () {
      this.playTone(880, 0.14, 'sine', 0.11);
      this.playTone(1318, 0.2, 'sine', 0.08, 0.05);
    },
    playKey: function () {
      var notes = [523, 659, 784, 1046];
      for (var i = 0; i < notes.length; i++) this.playTone(notes[i], 0.22, 'triangle', 0.11, i * 0.07);
    },
    playGateOpen: function () {
      var chord = [392, 523, 659, 784];
      for (var i = 0; i < chord.length; i++) this.playTone(chord[i], 0.7, 'sine', 0.09, i * 0.03);
    },
    playLocked: function () {
      this.playTone(140, 0.18, 'square', 0.06, 0, 90);
    },
    playHit: function () {
      this.playTone(110, 0.25, 'sawtooth', 0.13, 0, 55);
      this.playTone(70, 0.3, 'sine', 0.16);
    },
    playWin: function () {
      var melody = [523, 659, 784, 1046, 784, 1046, 1318];
      for (var i = 0; i < melody.length; i++) this.playTone(melody[i], 0.3, 'triangle', 0.12, i * 0.11);
    },
    playFail: function () {
      var notes = [392, 330, 262, 196];
      for (var i = 0; i < notes.length; i++) this.playTone(notes[i], 0.32, 'triangle', 0.1, i * 0.14);
    },
    playClick: function () {
      this.playTone(660, 0.07, 'triangle', 0.07);
    },
    playStart: function () {
      this.playTone(440, 0.12, 'triangle', 0.08);
      this.playTone(660, 0.16, 'triangle', 0.08, 0.08);
    },

    playEvent: function (name) {
      if (name === 'gem') this.playGem();
      else if (name === 'key') this.playKey();
      else if (name === 'gateOpen') this.playGateOpen();
      else if (name === 'locked') this.playLocked();
      else if (name === 'hit') this.playHit();
      else if (name === 'win') this.playWin();
      else if (name === 'fail') this.playFail();
      else if (name === 'start') this.playStart();
    }
  };

  global.LanternDeep = global.LanternDeep || {};
  global.LanternDeep.AudioBank = AudioBank;
})(typeof window !== 'undefined' ? window : globalThis);
