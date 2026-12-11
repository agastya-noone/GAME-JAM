export class Controls {
  constructor(canvas, onPointerLockChange) {
    this.keys = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.jumpRequested = false;
    this.interactRequested = false;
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
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock();
      }
    });
  }

  handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
    }

    if (key === " " && !event.repeat) {
      this.jumpRequested = true;
    }
    if (key === "e" && !event.repeat) {
      this.interactRequested = true;
    }
    this.keys.add(key);
  }

  handleKeyUp(event) {
    this.keys.delete(event.key.toLowerCase());
  }

  handleMouseMove(event) {
    if (document.pointerLockElement === this.canvas) {
      this.lookX += event.movementX;
      this.lookY += event.movementY;
    }
  }

  handlePointerLockChange() {
    this.onPointerLockChange(document.pointerLockElement === this.canvas);
  }

  getMovement() {
    const x = Number(this.keys.has("d") || this.keys.has("arrowright")) -
      Number(this.keys.has("a") || this.keys.has("arrowleft"));
    const z = Number(this.keys.has("w") || this.keys.has("arrowup")) -
      Number(this.keys.has("s") || this.keys.has("arrowdown"));
    return { x, z };
  }

  consumeLook() {
    const look = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return look;
  }

  consumeJump() {
    const requested = this.jumpRequested;
    this.jumpRequested = false;
    return requested;
  }

  consumeInteract() {
    const requested = this.interactRequested;
    this.interactRequested = false;
    return requested;
  }

  isLocked() {
    return document.pointerLockElement === this.canvas;
  }
}
