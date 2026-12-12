// Keyboard and mouse input: held directions, one-shot keys and canvas clicks.
(function (global) {
  'use strict';

  var Input = {
    held: {},
    pressedQueue: [],
    click: null,
    mouseX: 0,
    mouseY: 0,

    attach: function (canvas) {
      var self = this;
      global.addEventListener('keydown', function (event) {
        var key = event.key.toLowerCase();
        if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(key) >= 0) event.preventDefault();
        if (!self.held[key]) self.pressedQueue.push(key);
        self.held[key] = true;
      });
      global.addEventListener('keyup', function (event) {
        self.held[event.key.toLowerCase()] = false;
      });
      canvas.addEventListener('mousemove', function (event) {
        var rect = canvas.getBoundingClientRect();
        self.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
        self.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
      });
      canvas.addEventListener('click', function (event) {
        var rect = canvas.getBoundingClientRect();
        self.click = {
          x: (event.clientX - rect.left) * (canvas.width / rect.width),
          y: (event.clientY - rect.top) * (canvas.height / rect.height)
        };
      });
    },

    movementVector: function () {
      var dx = 0;
      var dy = 0;
      if (this.held['a'] || this.held['arrowleft']) dx -= 1;
      if (this.held['d'] || this.held['arrowright']) dx += 1;
      if (this.held['w'] || this.held['arrowup']) dy -= 1;
      if (this.held['s'] || this.held['arrowdown']) dy += 1;
      if (dx !== 0 && dy !== 0) dy = 0;
      return { dx: dx, dy: dy, sprint: !!(this.held['shift']) };
    },

    consumePressed: function () {
      var pressed = this.pressedQueue.slice();
      this.pressedQueue = [];
      return pressed;
    },

    consumeClick: function () {
      var click = this.click;
      this.click = null;
      return click;
    }
  };

  global.LanternDeep = global.LanternDeep || {};
  global.LanternDeep.Input = Input;
})(typeof window !== 'undefined' ? window : globalThis);
