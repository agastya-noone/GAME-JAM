export class Controls {
  constructor(canvas, onPointerLockChange) {
    this.keys = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.jumpRequested = false;
    this.abilityRequested = false;
    this.timelineSwitchRequested = false;
    this.interactRequested = false;
    this.movement = { x: 0, z: 0 };
    this.look = { x: 0, y: 0 };
    this.enabled = false;
    this.interactionBlocked = false;
    this.canvas = canvas;
    this.onPointerLockChange = onPointerLockChange;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handlePointerLockChange = this.handlePointerLockChange.bind(this);

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    document.addEventListener("mousemove", this.handleMouseMove);
    document.addEventListener("pointerlockchange", this.handlePointerLockChange);
    canvas.addEventListener("click", () => {
      if (this.enabled && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock();
      }
    });
  }

  handleKeyDown(event) {
    if (!this.enabled) {
      return;
    }

    if (
      event.target instanceof Element &&
      event.target.closest("button, input, textarea, select, [contenteditable='true']")
    ) {
      return;
    }

    const key = event.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright", "f"].includes(key)) {
      event.preventDefault();
    }

    if (key === " " && !event.repeat) {
      this.jumpRequested = true;
    }
    if (key === "e" && !event.repeat) {
      this.interactRequested = true;
    }
    if (key === "q" && !event.repeat) {
      this.abilityRequested = true;
    }
    if (key === "f" && !event.repeat) {
      this.timelineSwitchRequested = true;
    }
    this.keys.add(key);
  }

  handleKeyUp(event) {
    this.keys.delete(event.key.toLowerCase());
  }

  handleMouseMove(event) {
    if (this.enabled && document.pointerLockElement === this.canvas) {
      this.lookX += event.movementX;
      this.lookY += event.movementY;
    }
  }

  enable() {
    this.clearInput();
    this.enabled = true;
  }

  clearInput() {
    this.keys.clear();
    this.lookX = 0;
    this.lookY = 0;
    this.jumpRequested = false;
    this.abilityRequested = false;
    this.timelineSwitchRequested = false;
    this.interactRequested = false;
    this.interactionBlocked = false;
  }

  beginFrame() {
    this.interactionBlocked = false;
  }

  blockInteraction() {
    this.interactionBlocked = true;
  }

  handlePointerLockChange() {
    this.onPointerLockChange(document.pointerLockElement === this.canvas);
  }

  getMovement() {
    if (!this.enabled) {
      this.movement.x = 0;
      this.movement.z = 0;
      return this.movement;
    }

    const x = Number(this.keys.has("d") || this.keys.has("arrowright")) -
      Number(this.keys.has("a") || this.keys.has("arrowleft"));
    const z = Number(this.keys.has("w") || this.keys.has("arrowup")) -
      Number(this.keys.has("s") || this.keys.has("arrowdown"));
    this.movement.x = x;
    this.movement.z = z;
    return this.movement;
  }

  consumeLook() {
    if (!this.enabled) {
      this.lookX = 0;
      this.lookY = 0;
      this.look.x = 0;
      this.look.y = 0;
      return this.look;
    }

    this.look.x = this.lookX;
    this.look.y = this.lookY;
    this.lookX = 0;
    this.lookY = 0;
    return this.look;
  }

  consumeJump() {
    if (!this.enabled) {
      this.jumpRequested = false;
      return false;
    }

    const requested = this.jumpRequested;
    this.jumpRequested = false;
    return requested;
  }

  consumeInteract() {
    if (!this.enabled) {
      this.interactRequested = false;
      return false;
    }

    const requested = this.interactRequested;
    this.interactRequested = false;
    return requested;
  }

  consumeAbility() {
    if (!this.enabled) {
      this.abilityRequested = false;
      return false;
    }

    const requested = this.abilityRequested;
    this.abilityRequested = false;
    return requested;
  }

  consumeTimelineSwitch() {
    if (!this.enabled) {
      this.timelineSwitchRequested = false;
      return false;
    }

    const requested = this.timelineSwitchRequested;
    this.timelineSwitchRequested = false;
    return requested;
  }

  isLocked() {
    return document.pointerLockElement === this.canvas;
  }

  isKeyDown(key) {
    const normalizedKey = key.toLowerCase();
    return this.enabled &&
      !(normalizedKey === "e" && this.interactionBlocked) &&
      this.keys.has(normalizedKey);
  }
}
