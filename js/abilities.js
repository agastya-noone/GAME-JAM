import * as THREE from "three";

const MAGNETIC_RANGE = 14;
const MAGNETIC_COOLDOWN = 4.5;
const PARTICLE_COUNT = 4;

export class Abilities {
  constructor(
    scene,
    robot,
    controls,
    inventory,
    magneticTargets,
    reconstruction,
    elements,
    audio = null
  ) {
    this.scene = scene;
    this.robot = robot;
    this.controls = controls;
    this.inventory = inventory;
    this.magneticTargets = magneticTargets;
    this.reconstruction = reconstruction;
    this.elements = elements;
    this.audio = audio;

    this.activeTarget = null;
    this.cooldown = 0;
    this.messageTime = 0;
    this.particleTimer = 0;
    this.elapsedTime = 0;
    this.effects = [];
    this.pullTarget = new THREE.Vector3();
    this.pullDirection = new THREE.Vector3();
    this.lastStatus = "";
    this.lastEquipped = null;
    this.lastMessageVisible = null;
  }

  update(deltaTime) {
    this.elapsedTime += deltaTime;
    this.cooldown = Math.max(0, this.cooldown - deltaTime);
    this.messageTime = Math.max(0, this.messageTime - deltaTime);

    if (this.controls.consumeAbility()) {
      this.handleAbilityPress();
    }

    if (this.activeTarget) {
      this.pullActiveTarget(deltaTime);
    }

    this.updateHighlights();
    this.updateEffects(deltaTime);
    this.updateInterface();
  }

  handleAbilityPress() {
    if (!this.reconstruction.isEquipped) {
      this.showMessage("Magnetic Arm required. Use the reconstruction station.");
      return;
    }

    if (this.activeTarget) {
      this.activeTarget = null;
      this.cooldown = MAGNETIC_COOLDOWN;
      this.audio?.play("magneticRelease");
      this.showMessage("Magnetic field released.");
      return;
    }

    if (this.cooldown > 0) {
      this.showMessage(`Magnetic field recharging: ${this.cooldown.toFixed(1)}s`);
      return;
    }

    const target = this.findNearestTarget();
    if (!target) {
      this.showMessage("No magnetic metal detected nearby.");
      return;
    }

    this.activeTarget = target;
    this.particleTimer = 0;
    this.audio?.play("magnetic");
    this.showMessage("Magnetic pull engaged. Press Q to release.");
  }

  findNearestTarget() {
    let nearest = null;
    let nearestDistance = MAGNETIC_RANGE;

    for (const target of this.magneticTargets) {
      if (target.collected || target.available === false) {
        continue;
      }

      const distance = this.robot.group.position.distanceTo(target.group.position);
      if (distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  pullActiveTarget(deltaTime) {
    const target = this.activeTarget;
    if (!target || target.collected) {
      this.activeTarget = null;
      return;
    }

    this.pullTarget.copy(this.robot.group.position);
    this.pullTarget.y += 1.05;
    const smoothing = 1 - Math.exp(-4.5 * deltaTime);
    target.group.position.lerp(this.pullTarget, smoothing);

    this.particleTimer -= deltaTime;
    if (this.particleTimer <= 0) {
      this.spawnMagneticParticles(target.group.position);
      this.particleTimer = 0.3;
    }

    if (target.group.position.distanceTo(this.robot.group.position) < 1.5) {
      this.collectTarget(target);
    }
  }

  collectTarget(target) {
    if (target.isExitGateLatch) {
      target.collected = true;
      target.group.visible = false;
      this.removeTargetFromScene(target);
      target.onCollected();
      this.activeTarget = null;
      this.cooldown = MAGNETIC_COOLDOWN;
      this.showMessage("Magnetic latch released. The exit gate is open.");
      return;
    }

    if (!this.inventory.add(target)) {
      target.collected = true;
      target.group.visible = false;
      this.removeTargetFromScene(target);
      this.activeTarget = null;
      return;
    }

    target.collected = true;
    target.group.visible = false;
    this.removeTargetFromScene(target);
    this.activeTarget = null;
    this.cooldown = MAGNETIC_COOLDOWN;
    this.showMessage(`${target.componentName} collected.`);
  }

  removeTargetFromScene(target) {
    target.group.parent?.remove(target.group);
    target.highlightMaterial.dispose();
    for (const geometry of target.ownedGeometries ?? []) {
      geometry.dispose();
    }
  }

  updateHighlights() {
    for (const target of this.magneticTargets) {
      if (target.collected) {
        continue;
      }

      if (target.available === false) {
        target.highlightMaterial.emissiveIntensity = 0.08;
        continue;
      }

      const distance = this.robot.group.position.distanceTo(target.group.position);
      const inRange = this.reconstruction.isEquipped && distance <= MAGNETIC_RANGE;
      const isPulling = target === this.activeTarget;
      const pulse = 0.5 + Math.sin(this.elapsedTime * 7) * 0.25;
      target.highlightMaterial.emissiveIntensity = inRange
        ? (isPulling ? 2.4 : 0.7) + pulse
        : 0.12;
    }
  }

  spawnMagneticParticles(position) {
    const coordinates = new Float32Array(PARTICLE_COUNT * 3);
    const velocities = [];
    this.pullDirection.subVectors(this.robot.group.position, position).normalize();

    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      coordinates[index * 3] = position.x + (Math.random() - 0.5) * 0.7;
      coordinates[index * 3 + 1] = position.y + Math.random() * 0.8;
      coordinates[index * 3 + 2] = position.z + (Math.random() - 0.5) * 0.7;
      velocities.push(
        this.pullDirection.clone().multiplyScalar(1.3 + Math.random() * 1.6)
          .add(new THREE.Vector3(0, Math.random() * 1.1, 0))
      );
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(coordinates, 3));
    const material = new THREE.PointsMaterial({
      color: 0x73fff0,
      size: 0.11,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geometry, material);
    this.scene.add(points);
    this.effects.push({ points, velocities, age: 0, duration: 0.48 });
  }

  updateEffects(deltaTime) {
    for (let index = this.effects.length - 1; index >= 0; index -= 1) {
      const effect = this.effects[index];
      effect.age += deltaTime;
      const positions = effect.points.geometry.attributes.position;

      for (let particle = 0; particle < PARTICLE_COUNT; particle += 1) {
        const offset = particle * 3;
        positions.array[offset] += effect.velocities[particle].x * deltaTime;
        positions.array[offset + 1] += effect.velocities[particle].y * deltaTime;
        positions.array[offset + 2] += effect.velocities[particle].z * deltaTime;
      }

      positions.needsUpdate = true;
      effect.points.material.opacity = Math.max(0, 0.9 * (1 - effect.age / effect.duration));
      if (effect.age >= effect.duration) {
        this.scene.remove(effect.points);
        effect.points.geometry.dispose();
        effect.points.material.dispose();
        this.effects.splice(index, 1);
      }
    }
  }

  showMessage(message) {
    this.elements.message.textContent = message;
    this.messageTime = 2.2;
  }

  updateInterface() {
    const isEquipped = this.reconstruction.isEquipped;
    if (this.lastEquipped !== isEquipped) {
      this.elements.icon.classList.toggle("is-equipped", isEquipped);
      this.lastEquipped = isEquipped;
    }

    let status;
    if (!isEquipped) {
      status = "LOCKED";
    } else if (this.activeTarget) {
      status = "PULLING · Q TO RELEASE";
    } else if (this.cooldown > 0) {
      status = `COOLDOWN · ${this.cooldown.toFixed(1)}s`;
    } else {
      status = "READY · PRESS Q";
    }
    if (status !== this.lastStatus) {
      this.elements.status.textContent = status;
      this.lastStatus = status;
    }

    const messageVisible = this.messageTime > 0;
    if (messageVisible !== this.lastMessageVisible) {
      this.elements.message.hidden = !messageVisible;
      this.lastMessageVisible = messageVisible;
    }
  }
}
