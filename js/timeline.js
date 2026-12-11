import * as THREE from "three";

export const TIMELINE_PAST = "PAST";
export const TIMELINE_FUTURE = "FUTURE";

const ANCHOR_DISTANCE = 3.5;
const RELAY_DISTANCE = 3.2;
const RELAY_REPAIR_TIME = 2;

export class TimelineSystem {
  constructor(scene, robot, controls, world, elements) {
    this.scene = scene;
    this.robot = robot;
    this.controls = controls;
    this.world = world;
    this.worldState = world.worldState;
    this.elements = elements;

    this.timeline = TIMELINE_PAST;
    this.repairingRelay = false;
    this.repairProgress = 0;
    this.wasInteractHeld = false;
    this.messageTime = 0;
    this.flashTime = 0;
    this.elapsedTime = 0;

    this.robotPosition = new THREE.Vector3();
    this.anchorPosition = new THREE.Vector3();
    this.relayPosition = new THREE.Vector3();
    this.missingPartStart = world.relayVisuals.missingPart.position.clone();

    this.worldState.currentTimeline = this.timeline;
    this.applyTimelineLook();
    this.applyWorldState();
    this.updateHud();
  }

  update(deltaTime) {
    this.elapsedTime += deltaTime;
    this.robot.group.getWorldPosition(this.robotPosition);
    this.world.chronoAnchor.group.getWorldPosition(this.anchorPosition);
    this.world.relay.getWorldPosition(this.relayPosition);

    const nearAnchor =
      this.robotPosition.distanceTo(this.anchorPosition) <= ANCHOR_DISTANCE;
    const nearRelay =
      this.robotPosition.distanceTo(this.relayPosition) <= RELAY_DISTANCE;

    if (this.controls.consumeTimelineSwitch()) {
      if (nearAnchor) {
        this.switchTimeline();
      } else {
        this.showMessage("A Chrono Anchor is required to shift timelines.");
      }
    }

    const interactHeld = this.controls.isKeyDown("e");
    const pressedThisFrame = interactHeld && !this.wasInteractHeld;
    this.wasInteractHeld = interactHeld;
    this.controls.consumeInteract();
    this.updateRelayRepair(deltaTime, nearRelay, pressedThisFrame);

    const anchor = this.world.chronoAnchor;
    anchor.glowMaterial.emissiveIntensity = nearAnchor
      ? 2.1 + Math.sin(this.elapsedTime * 4) * 0.35
      : 1.1;
    anchor.light.intensity = nearAnchor ? 2 : 1.2;

    if (this.world.futureMachine.isPowered) {
      this.world.futureMachine.rotor.rotation.z += deltaTime * 1.4;
    }

    this.applyWorldState();
    this.updateHud(nearAnchor, nearRelay);
    this.updateMessages(deltaTime);
  }

  switchTimeline() {
    this.timeline = this.timeline === TIMELINE_PAST
      ? TIMELINE_FUTURE
      : TIMELINE_PAST;
    this.worldState.currentTimeline = this.timeline;

    this.applyTimelineLook();
    this.applyWorldState();
    this.triggerFlash();

    if (this.timeline === TIMELINE_FUTURE) {
      this.showMessage(this.worldState.powerRelayRepaired
        ? "THE FUTURE CHANGED · FACTORY POWER RESTORED"
        : "FUTURE · THE FACTORY REMAINS UNPOWERED");
    } else {
      this.showMessage(this.worldState.powerRelayRepaired
        ? "PAST · THE RELAY REPAIR IS PRESERVED"
        : "PAST · FIND THE BROKEN POWER RELAY");
    }
  }

  updateRelayRepair(deltaTime, nearRelay, pressedThisFrame) {
    const canRepair =
      this.timeline === TIMELINE_PAST && !this.worldState.powerRelayRepaired;

    if (this.repairingRelay && (!nearRelay || !canRepair)) {
      this.repairingRelay = false;
      this.repairProgress = 0;
      this.world.relayVisuals.missingPart.position.copy(this.missingPartStart);
      this.world.relayVisuals.missingPart.rotation.set(0, 0, 0);
    }

    if (pressedThisFrame && nearRelay && canRepair) {
      this.repairingRelay = true;
      this.repairProgress = 0;
    }

    if (!this.repairingRelay) {
      return;
    }

    this.repairProgress += deltaTime / RELAY_REPAIR_TIME;
    this.world.relayVisuals.missingPart.position.lerpVectors(
      this.missingPartStart,
      this.world.relayVisuals.socketPosition,
      Math.min(this.repairProgress, 1)
    );
    this.world.relayVisuals.missingPart.rotation.y += deltaTime * 3;
    if (this.repairProgress >= 1) {
      this.worldState.powerRelayRepaired = true;
      this.repairingRelay = false;
      this.repairProgress = 0;
      this.applyWorldState();
      this.showMessage("POWER RELAY RESTORED · RETURN TO THE FUTURE");
    }
  }

  applyTimelineLook() {
    const isPast = this.timeline === TIMELINE_PAST;
    const skyColor = isPast ? 0x9d9a88 : 0x899994;
    this.scene.background.setHex(skyColor);
    this.scene.fog.color.setHex(skyColor);
    this.world.lighting.sun.color.setHex(isPast ? 0xffdfb5 : 0xffd0a1);
    this.world.lighting.sun.intensity = isPast ? 3 : 2.7;
    this.world.lighting.hemisphere.intensity = isPast ? 2 : 1.8;
  }

  applyWorldState() {
    const repaired = this.worldState.powerRelayRepaired;
    const futurePowered = repaired && this.timeline === TIMELINE_FUTURE;

    this.world.relayVisuals.missingPart.visible = !repaired;
    this.world.relayVisuals.installedPart.visible = repaired;
    this.world.relayVisuals.glow.intensity = repaired
      ? 3.5
      : this.repairingRelay
        ? 1.2 + Math.sin(this.elapsedTime * 18) * 0.6
        : 0;

    this.world.powerGrid.cableMaterial.emissiveIntensity = futurePowered ? 2.2 : 0.02;
    for (const indicator of this.world.powerGrid.indicators) {
      indicator.material.emissiveIntensity = futurePowered ? 3.2 : 0.03;
      indicator.light.intensity = futurePowered ? 3.6 : 0;
    }

    this.world.futureMachine.isPowered = futurePowered;
    this.world.futureMachine.statusMaterial.emissiveIntensity = futurePowered ? 3.4 : 0.02;
    this.world.futureMachine.light.intensity = futurePowered ? 4.5 : 0;

    const salvageAvailable = futurePowered && !this.world.futureSalvage.collected;
    this.world.futureSalvage.available = salvageAvailable;
    this.world.futureSalvage.group.visible = salvageAvailable;
  }

  updateHud(nearAnchor = false, nearRelay = false) {
    this.elements.indicator.textContent = this.timeline;
    this.elements.indicator.dataset.timeline = this.timeline.toLowerCase();
    this.elements.anchorIcon.classList.toggle("is-nearby", nearAnchor);

    let prompt = "";
    if (nearAnchor) {
      const nextTimeline = this.timeline === TIMELINE_PAST
        ? TIMELINE_FUTURE
        : TIMELINE_PAST;
      prompt = `F  ·  Shift to ${nextTimeline}`;
    } else if (nearRelay) {
      if (this.timeline === TIMELINE_PAST && !this.worldState.powerRelayRepaired) {
        prompt = this.repairingRelay
          ? "Repairing the power relay..."
          : "E  ·  Repair the broken power relay";
      } else if (this.worldState.powerRelayRepaired) {
        prompt = "Power relay restored";
      } else {
        prompt = "Power relay is damaged in this timeline";
      }
    }

    this.elements.prompt.textContent = prompt;
    this.elements.repairPanel.hidden = !(
      nearRelay &&
      this.timeline === TIMELINE_PAST &&
      !this.worldState.powerRelayRepaired
    );
    this.elements.repairPrompt.textContent = this.repairingRelay
      ? "Restoring the relay connection..."
      : "Press E to begin repair";
    this.elements.repairProgressSection.hidden = !this.repairingRelay;
    this.elements.repairProgressBar.style.width =
      `${Math.min(this.repairProgress, 1) * 100}%`;
    this.elements.repairProgressTrack.setAttribute(
      "aria-valuenow",
      String(Math.round(Math.min(this.repairProgress, 1) * 100))
    );
  }

  triggerFlash() {
    this.elements.flash.classList.remove("is-active");
    void this.elements.flash.offsetWidth;
    this.elements.flash.classList.add("is-active");
    this.flashTime = 0.48;
  }

  showMessage(message) {
    this.elements.message.textContent = message;
    this.elements.message.hidden = false;
    this.messageTime = 2.8;
  }

  updateMessages(deltaTime) {
    if (this.messageTime > 0) {
      this.messageTime = Math.max(0, this.messageTime - deltaTime);
    }
    this.elements.message.hidden = this.messageTime === 0;

    if (this.flashTime > 0) {
      this.flashTime = Math.max(0, this.flashTime - deltaTime);
    }
    if (this.flashTime === 0) {
      this.elements.flash.classList.remove("is-active");
    }
  }
}
