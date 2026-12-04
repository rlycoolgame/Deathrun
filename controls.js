// Unified Desktop + iPad Multi-Touch Input Controller.
// Supports simultaneous keyboard/mouse, Bluetooth keyboards on iPad,
// and full multi-touch virtual joystick + Jump/Slide/Sprint + camera drag + Trapper tap.

export class InputController {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.cb = callbacks;

    this.keys = new Set();
    this.isTouchDevice = this._detectTouch();
    this.role = 'none'; // 'runner' | 'trapper' | 'spectator' | 'none'

    // Settings
    this.cameraSensitivity = 1.0;
    this.joystickSide = 'left'; // 'left' | 'right'
    this.touchSize = 'medium'; // 'small' | 'medium' | 'large'

    // Joystick state
    this.joyPointerId = null;
    this.joyOriginX = 0;
    this.joyOriginY = 0;
    this.joyX = 0; // -1..1
    this.joyY = 0; // -1..1 (negative = forward/up)
    this.joyMag = 0;

    // Touch action states
    this.touchSprintToggle = false;
    this.jumpBuffered = false;
    this.slideBuffered = false;

    // Camera drag / tap state
    this.camPointerId = null;
    this.camLastX = 0;
    this.camLastY = 0;
    this.camStartX = 0;
    this.camStartY = 0;
    this.camStartTime = 0;
    this.camDeltaX = 0;
    this.camDeltaY = 0;

    // Mouse desktop drag state
    this.mouseDown = false;

    // DOM elements (populated via bindTouchDOM)
    this.elTouchRoot = null;
    this.elJoyZone = null;
    this.elJoyBase = null;
    this.elJoyKnob = null;
    this.elBtnJump = null;
    this.elBtnSlide = null;
    this.elBtnSprint = null;
    this.elSlideCdFill = null;
    this.elSlideCdText = null;

    this._bindKeyboard();
    this._bindCanvasPointer();
  }

  _detectTouch() {
    if (typeof window === 'undefined') return false;
    return (
      'ontouchstart' in window ||
      (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    );
  }

  applySettings(settings) {
    if (!settings) return;
    this.cameraSensitivity = Number(settings.cameraSensitivity) || 1.0;
    this.joystickSide = settings.joystickSide === 'right' ? 'right' : 'left';
    this.touchSize = settings.touchSize || 'medium';

    if (this.elTouchRoot) {
      this.elTouchRoot.classList.toggle('joy-right', this.joystickSide === 'right');
      const scale = this.touchSize === 'small' ? 0.86 : this.touchSize === 'large' ? 1.18 : 1.0;
      this.elTouchRoot.style.setProperty('--touch-scale', String(scale));
    }
  }

  setRole(role) {
    this.role = role;
    this.resetTransient();
    this._updateTouchVisibility();
  }

  resetTransient() {
    this.joyPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.joyMag = 0;
    this.camPointerId = null;
    this.mouseDown = false;
    this.camDeltaX = 0;
    this.camDeltaY = 0;
    this.jumpBuffered = false;
    this.slideBuffered = false;
    if (this.elJoyKnob) {
      this.elJoyKnob.style.transform = 'translate(-50%, -50%)';
    }
    if (this.elJoyBase) {
      this.elJoyBase.classList.remove('active');
      this.elJoyBase.style.left = '';
      this.elJoyBase.style.top = '';
      this.elJoyBase.style.right = '';
      this.elJoyBase.style.bottom = '';
      this.elJoyBase.style.transform = '';
    }
  }

  _updateTouchVisibility() {
    if (!this.elTouchRoot) return;
    const showRunnerTouch = this.isTouchDevice && this.role === 'runner';
    this.elTouchRoot.classList.toggle('hidden', !showRunnerTouch);
  }

  bindTouchDOM({ root, joyZone, joyBase, joyKnob, btnJump, btnSlide, btnSprint, slideCdFill, slideCdText }) {
    this.elTouchRoot = root;
    this.elJoyZone = joyZone;
    this.elJoyBase = joyBase;
    this.elJoyKnob = joyKnob;
    this.elBtnJump = btnJump;
    this.elBtnSlide = btnSlide;
    this.elBtnSprint = btnSprint;
    this.elSlideCdFill = slideCdFill;
    this.elSlideCdText = slideCdText;

    // Dynamic floating virtual joystick: snaps to wherever the thumb lands!
    if (joyZone) {
      joyZone.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        if (this.joyPointerId !== null) return;
        e.preventDefault();
        e.stopPropagation();
        this._markTouchActive(e);
        this.joyPointerId = e.pointerId;
        try {
          joyZone.setPointerCapture(e.pointerId);
        } catch (_) {}

        // Place the joystick center right where the finger landed
        const zoneRect = joyZone.getBoundingClientRect();
        const halfBase = joyBase ? joyBase.offsetWidth * 0.5 : 64;
        const relX = Math.max(halfBase, Math.min(zoneRect.width - halfBase, e.clientX - zoneRect.left));
        const relY = Math.max(halfBase, Math.min(zoneRect.height - halfBase, e.clientY - zoneRect.top));

        this.joyOriginX = zoneRect.left + relX;
        this.joyOriginY = zoneRect.top + relY;

        if (this.elJoyBase) {
          this.elJoyBase.classList.add('active');
          this.elJoyBase.style.left = `${relX}px`;
          this.elJoyBase.style.top = `${relY}px`;
          this.elJoyBase.style.right = 'auto';
          this.elJoyBase.style.bottom = 'auto';
          this.elJoyBase.style.transform = 'translate(-50%, -50%)';
        }
        this._updateJoystick(e.clientX, e.clientY);
      });

      joyZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        e.preventDefault();
        this._updateJoystick(e.clientX, e.clientY);
      });

      const endJoy = (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        e.preventDefault();
        this.joyPointerId = null;
        this.joyX = 0;
        this.joyY = 0;
        this.joyMag = 0;
        if (this.elJoyKnob) {
          this.elJoyKnob.style.transform = 'translate(-50%, -50%)';
        }
        if (this.elJoyBase) {
          this.elJoyBase.classList.remove('active');
          this.elJoyBase.style.left = '';
          this.elJoyBase.style.top = '';
          this.elJoyBase.style.right = '';
          this.elJoyBase.style.bottom = '';
          this.elJoyBase.style.transform = '';
        }
      };
      joyZone.addEventListener('pointerup', endJoy);
      joyZone.addEventListener('pointercancel', endJoy);
    }

    // Action buttons (multi-touch safe)
    const bindActionBtn = (el, onDown) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._markTouchActive(e);
        el.classList.add('pressed');
        onDown();
      });
      const clear = () => el.classList.remove('pressed');
      el.addEventListener('pointerup', clear);
      el.addEventListener('pointercancel', clear);
      el.addEventListener('pointerleave', clear);
    };

    bindActionBtn(btnJump, () => {
      this.jumpBuffered = true;
    });

    bindActionBtn(btnSlide, () => {
      this.slideBuffered = true;
    });

    bindActionBtn(btnSprint, () => {
      this.touchSprintToggle = !this.touchSprintToggle;
      if (btnSprint) btnSprint.classList.toggle('active-toggle', this.touchSprintToggle);
    });

    this._updateTouchVisibility();
  }

  setSlideCooldown(ratio, remainingSec) {
    if (this.elSlideCdFill) {
      this.elSlideCdFill.style.height = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    }
    if (this.elSlideCdText) {
      this.elSlideCdText.textContent = remainingSec > 0.05 ? `${remainingSec.toFixed(1)}s` : '';
    }
    if (this.elBtnSlide) {
      this.elBtnSlide.classList.toggle('on-cooldown', ratio > 0.01);
    }
  }

  _markTouchActive(e) {
    if (e.pointerType === 'touch' && !this.isTouchDevice) {
      this.isTouchDevice = true;
      this._updateTouchVisibility();
    }
  }

  _updateJoystick(clientX, clientY) {
    const maxR = 46;
    const dx = clientX - this.joyOriginX;
    const dy = clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const cx = Math.cos(angle) * clamped;
    const cy = Math.sin(angle) * clamped;

    const norm = clamped / maxR;
    if (norm < 0.12) {
      this.joyX = 0;
      this.joyY = 0;
      this.joyMag = 0;
    } else {
      this.joyX = cx / maxR;
      this.joyY = cy / maxR;
      this.joyMag = norm;
    }

    if (this.elJoyKnob) {
      this.elJoyKnob.style.transform = `translate(calc(-50% + ${cx.toFixed(1)}px), calc(-50% + ${cy.toFixed(1)}px))`;
    }
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      // Do not hijack typing inside inputs or textareas
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        if (this.role !== 'none') e.preventDefault();
      }

      if (!this.keys.has(code)) {
        if (code === 'Space') this.jumpBuffered = true;
        if (code === 'KeyC' || code === 'ControlLeft') this.slideBuffered = true;

        // Trapper number keys 1-8
        if (this.role === 'trapper' && code.startsWith('Digit')) {
          const num = Number(code.slice(5));
          if (num >= 1 && num <= 8 && this.cb.onTrapperKey) {
            this.cb.onTrapperKey(num - 1);
          }
        }
      }
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.resetTransient();
    });
  }

  _bindCanvasPointer() {
    if (!this.canvas) return;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.role === 'none') return;
      this._markTouchActive(e);
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      this.camPointerId = e.pointerId;
      this.camLastX = e.clientX;
      this.camLastY = e.clientY;
      this.camStartX = e.clientX;
      this.camStartY = e.clientY;
      this.camStartTime = performance.now();
      this.mouseDown = true;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.camPointerId) return;
      const dx = e.clientX - this.camLastX;
      const dy = e.clientY - this.camLastY;
      this.camLastX = e.clientX;
      this.camLastY = e.clientY;
      this.camDeltaX += dx * this.cameraSensitivity;
      this.camDeltaY += dy * this.cameraSensitivity;
    });

    const endCam = (e) => {
      if (e.pointerId !== this.camPointerId) return;
      const moved = Math.hypot(e.clientX - this.camStartX, e.clientY - this.camStartY);
      const dur = performance.now() - this.camStartTime;

      // Detect crisp tap/click on canvas for Trapper 3D trap activation!
      if (this.role === 'trapper' && moved < 16 && dur < 320 && this.cb.onWorldTap) {
        this.cb.onWorldTap(e.clientX, e.clientY);
      }

      this.camPointerId = null;
      this.mouseDown = false;
    };
    this.canvas.addEventListener('pointerup', endCam);
    this.canvas.addEventListener('pointercancel', endCam);
  }

  // Called once per simulation tick to read combined desktop + touch Runner input
  pollRunnerInput() {
    let moveX = 0;
    let moveY = 0; // -1 = forward, +1 = backward

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    // Combine with virtual joystick (larger magnitude wins)
    if (this.joyMag > 0.12) {
      moveX = this.joyX;
      moveY = this.joyY;
    }

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const keySprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const autoTouchSprint = this.joyMag > 0.82;
    const sprint = keySprint || this.touchSprintToggle || autoTouchSprint;

    // Full 360-degree camera yaw + vertical pitch
    let yawDelta = -this.camDeltaX * 0.006;
    const pitchDelta = this.camDeltaY * 0.0048;
    if (this.keys.has('KeyQ')) yawDelta += 0.04 * this.cameraSensitivity;
    if (this.keys.has('KeyE')) yawDelta -= 0.04 * this.cameraSensitivity;

    const jump = this.jumpBuffered;
    const slide = this.slideBuffered;

    this.jumpBuffered = false;
    this.slideBuffered = false;
    this.camDeltaX = 0;
    this.camDeltaY = 0;

    return { moveX, moveY, sprint, jump, slide, yawDelta, pitchDelta };
  }

  pollTrapperInput() {
    let pan = 0; // -1 toward start (+Z), +1 toward finish (-Z)
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      pan -= 1;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      pan += 1;
    }
    const dragX = this.camDeltaX;
    this.camDeltaX = 0;
    this.camDeltaY = 0;
    return { pan, dragX };
  }
}
