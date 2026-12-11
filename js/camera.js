import * as THREE from "three";

export class FollowCamera {
  constructor(camera, target) {
    this.camera = camera;
    this.target = target;
    this.yaw = 0;
    this.pitch = 0.32;
    this.mouseSensitivity = 0.0025;
    this.distance = 7.2;
    this.lookHeight = 1.25;
    this.focus = new THREE.Vector3();
    this.desiredPosition = new THREE.Vector3();
    this.forward = new THREE.Vector3();
  }

  rotate(horizontal, vertical) {
    this.yaw += horizontal * this.mouseSensitivity;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + vertical * this.mouseSensitivity,
      -0.05,
      0.95
    );
  }

  getForward() {
    return this.forward.set(-Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  update(deltaTime) {
    const focus = this.focus.copy(this.target.position);
    focus.y += this.lookHeight;

    const horizontalDistance = Math.cos(this.pitch) * this.distance;
    const desiredPosition = this.desiredPosition.set(
      focus.x + Math.sin(this.yaw) * horizontalDistance,
      focus.y + Math.sin(this.pitch) * this.distance,
      focus.z - Math.cos(this.yaw) * horizontalDistance
    );
    desiredPosition.y = Math.max(0.65, desiredPosition.y);

    const smoothing = 1 - Math.exp(-8 * deltaTime);
    this.camera.position.lerp(desiredPosition, smoothing);
    this.camera.lookAt(focus);
  }
}
