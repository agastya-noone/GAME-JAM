import * as THREE from "three";

const RELAY_SERVO_ID = "relay-servo";
const EXPLORE_DISTANCE = 8;
const EXIT_DISTANCE = 4.5;
const ANCHOR_OBJECTIVE_STEPS = new Set([2, 4, 5, 7, 10, 12]);
const PAST_REQUIRED_STEPS = new Set([2, 3, 5, 6, 10, 11]);
const FUTURE_REQUIRED_STEPS = new Set([4, 7, 8, 9, 12, 13]);

const OBJECTIVES = [
  "Explore the ruined future.",
  "Investigate the broken power relay.",
  "Travel to the past at the Chrono Anchor.",
  "Find and return the missing fuse to the relay.",
  "Return to the future and see the factory restored.",
  "Travel to the past to investigate the damaged water pipe.",
  "Recover the seed and plant it in the nearby soil.",
  "Return to the future and cross the new root bridge.",
  "Locate and salvage the newly accessible robot component.",
  "Equip the Relay Servo and test its ability.",
  "Travel to the past to deliver the forgotten warning.",
  "Find the warning note and deliver it to the maintenance engineer.",
  "Return to the future and inspect the protected machine.",
  "Salvage the preserved pressure regulator.",
  "Use the Magnetic Arm to clear the exit gate.",
  "Reach the marked exit."
];

const MISSIONS = [
  {
    title: "RESTORE THE POWER",
    description:
      "Trace the relay failure, repair it in the past, then return to the restored future.",
    firstStep: 0,
    lastStep: 4
  },
  {
    title: "BRING LIFE BACK",
    description:
      "Plant the forgotten seed in the past, then return to cross its new root bridge.",
    firstStep: 5,
    lastStep: 7
  },
  {
    title: "THE FORGOTTEN WARNING",
    description:
      "Recover the relay servo, then deliver the warning and salvage the protected machine's regulator.",
    firstStep: 8,
    lastStep: 13
  }
];

function getMissionIndex(step) {
  return MISSIONS.findIndex(
    (mission) => step >= mission.firstStep && step <= mission.lastStep
  );
}

export class LevelProgression {
  constructor(
    scene,
    robot,
    world,
    timeline,
    inventory,
    reconstruction,
    abilities,
    elements,
    audio = null
  ) {
    this.scene = scene;
    this.robot = robot;
    this.world = world;
    this.timeline = timeline;
    this.inventory = inventory;
    this.reconstruction = reconstruction;
    this.abilities = abilities;
    this.elements = elements;
    this.audio = audio;

    this.currentStep = world.worldState.missionStep ?? 0;
    this.currentStep = THREE.MathUtils.clamp(
      this.currentStep,
      0,
      OBJECTIVES.length - 1
    );
    world.worldState.missionStep = this.currentStep;
    this.isComplete = false;
    this.rootBridgeEntered = false;
    this.rootBridgeEntrySide = 0;
    this.startPosition = robot.group.position.clone();
    this.targetPosition = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.markerTime = 0;
    this.missionToastTime = 0;
    this.hudKey = "";
    this.marker = this.createMarker();
    this.abilityTestTarget = world.magneticTargets.find(
      (target) => target.id === "ferrous-scrap-3"
    );

    if (!this.abilityTestTarget) {
      throw new Error("The Magnetic Arm test target is missing from the world.");
    }

    this.world.exitGateTarget.available = false;
    this.abilityTestTarget.available = false;
    this.updateHud();
    this.directionArrow = this.createDirectionArrow();
    this.scene.add(this.directionArrow);
  }

  getCurrentMission() {
    const index = getMissionIndex(this.currentStep);
    return index < 0 ? null : MISSIONS[index];
  }

  canEquipComponent() {
    return this.currentStep === 9 && this.inventory.has(RELAY_SERVO_ID);
  }

  update(deltaTime) {
    if (this.isComplete) {
      return;
    }

    this.updateRootBridgeProgress();
    this.advanceWhenReady();
    if (this.isComplete) {
      return;
    }

    this.world.exitGateTarget.available =
      this.currentStep === 14 && !this.world.exitGateTarget.collected;
    this.abilityTestTarget.available =
      this.currentStep === 9 &&
      this.reconstruction.isEquipped &&
      !this.abilityTestTarget.collected;
    this.updateMarker(deltaTime);
    this.updateHud();
    this.updateMissionToast(deltaTime);
  }

  updateRootBridgeProgress() {
    if (
      this.currentStep !== 7 ||
      this.timeline.timeline !== "FUTURE" ||
      !this.world.worldState.seedPlanted ||
      this.world.worldState.rootBridgeCrossed
    ) {
      if (this.timeline.timeline !== "FUTURE") {
        this.rootBridgeEntered = false;
        this.rootBridgeEntrySide = 0;
      }
      return;
    }

    const position = this.robot.group.position;
    const gap = this.world.seedEvent.gap;
    const inCrossingLane = Math.abs(position.x - gap.centerX) <= 8;
    const insideGap =
      Math.abs(position.z - gap.centerZ) <= gap.depth / 2 + 0.4;

    if (inCrossingLane && insideGap) {
      if (!this.rootBridgeEntered) {
        this.rootBridgeEntered = true;
        this.rootBridgeEntrySide = position.z < gap.centerZ ? -1 : 1;
      }
    } else if (this.rootBridgeEntered) {
      const exitSide = position.z < gap.centerZ ? -1 : 1;
      if (exitSide !== this.rootBridgeEntrySide) {
        this.world.worldState.rootBridgeCrossed = true;
        this.timeline.showMessage("THE ROOT BRIDGE HOLDS · THE FAR SIDE IS OPEN");
      }
      this.rootBridgeEntered = false;
      this.rootBridgeEntrySide = 0;
    }
  }

  advanceWhenReady() {
    const worldState = this.world.worldState;
    let objectiveComplete = false;

    if (this.currentStep === 0) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        this.robot.group.position.distanceTo(this.startPosition) >= EXPLORE_DISTANCE;
      if (objectiveComplete) {
        worldState.explorationComplete = true;
      }
    } else if (this.currentStep === 1) {
      objectiveComplete =
        worldState.relayInvestigated &&
        worldState.maintenanceClueFound;
    } else if (this.currentStep === 2) {
      objectiveComplete =
        this.timeline.timeline === "PAST" &&
        worldState.maintenanceClueFound;
    } else if (this.currentStep === 3) {
      objectiveComplete = worldState.powerRelayRepaired;
    } else if (this.currentStep === 4) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.futureChangedSeen;
    } else if (this.currentStep === 5) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 6) {
      objectiveComplete = worldState.seedPlanted;
    } else if (this.currentStep === 7) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.rootBridgeCrossed;
    } else if (this.currentStep === 8) {
      objectiveComplete = this.inventory.has(RELAY_SERVO_ID);
    } else if (this.currentStep === 9) {
      objectiveComplete =
        this.reconstruction.isEquipped &&
        this.abilityTestTarget.collected;
    } else if (this.currentStep === 10) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 11) {
      objectiveComplete = worldState.warningDelivered;
    } else if (this.currentStep === 12) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.warningFutureSeen &&
        worldState.warningMachineInspected;
    } else if (this.currentStep === 13) {
      objectiveComplete = this.inventory.has("pressure-regulator");
    } else if (this.currentStep === 14) {
      objectiveComplete = this.world.exitGateTarget.collected;
      if (objectiveComplete) {
        this.world.exitGate.open = true;
        this.world.exitGate.group.visible = false;
      }
    } else if (this.currentStep === 15) {
      objectiveComplete =
        this.world.exitGate.open &&
        this.robot.group.position.distanceTo(this.world.exitPosition) <= EXIT_DISTANCE;
      if (objectiveComplete) {
        this.completeLevel();
        return;
      }
    }

    if (objectiveComplete) {
      const completedMission = getMissionIndex(this.currentStep);
      this.audio?.play("objective");
      this.currentStep += 1;
      this.world.worldState.missionStep = this.currentStep;
      this.timeline.applyWorldState();
      if (
        completedMission >= 0 &&
        getMissionIndex(this.currentStep) !== completedMission
      ) {
        this.showMissionComplete(completedMission);
      }
    }
  }

  getMarkerTarget() {
    const worldState = this.world.worldState;

    if (this.currentStep <= 1) {
      return this.currentStep === 1 && worldState.relayInvestigated
        ? this.world.maintenanceClue.group
        : this.world.relay;
    }
    if (ANCHOR_OBJECTIVE_STEPS.has(this.currentStep)) {
      if (
        (this.currentStep === 7 && this.timeline.timeline === "FUTURE") ||
        (this.currentStep === 12 && this.timeline.timeline === "FUTURE")
      ) {
        return this.currentStep === 7
          ? this.world.seedEvent.rootBridge
          : this.world.warningEvent.machine;
      }
      return this.world.chronoAnchor.group;
    }
    if (this.currentStep === 3) {
      if (this.timeline.timeline !== "PAST") {
        return this.world.chronoAnchor.group;
      }
      return worldState.fuseRecovered
        ? this.world.relay
        : this.world.fuseVisuals.group;
    }
    if (this.currentStep === 6) {
      if (this.timeline.timeline !== "PAST") {
        return this.world.chronoAnchor.group;
      }
      return worldState.seedRecovered
        ? this.world.seedEvent.soilPatch
        : this.world.seedEvent.seedGroup;
    }
    if (this.currentStep === 8) {
      return this.timeline.timeline === "FUTURE"
        ? this.world.futureSalvage.group
        : this.world.chronoAnchor.group;
    }
    if (this.currentStep === 9) {
      if (this.timeline.timeline !== "FUTURE") {
        return this.world.chronoAnchor.group;
      }
      return this.reconstruction.isEquipped
        ? this.abilityTestTarget.group
        : this.world.upgradeStation;
    }
    if (this.currentStep === 11) {
      if (this.timeline.timeline !== "PAST") {
        return this.world.chronoAnchor.group;
      }
      return worldState.warningFound
        ? this.world.warningEvent.engineer
        : this.world.warningEvent.noteGroup;
    }
    if (this.currentStep === 13) {
      return this.timeline.timeline === "FUTURE"
        ? this.world.warningEvent.component.group
        : this.world.chronoAnchor.group;
    }
    if (this.currentStep === 14) {
      return this.world.exitGateTarget.group;
    }
    return this.world.exitPosition;
  }

  createMarker() {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: 0x9bfff2,
      emissive: 0x36e9dd,
      emissiveIntensity: 1.8,
      roughness: 0.25,
      transparent: true,
      opacity: 0.82
    });

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.055, 5, 12),
      material
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.35;
    group.add(ring);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.1, 5),
      material
    );
    stem.position.y = 0.92;
    group.add(stem);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3, 0),
      material
    );
    crystal.position.y = 1.58;
    group.add(crystal);

    const taskArrow = new THREE.Group();
    const arrowShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 1, 6),
      material
    );
    arrowShaft.position.y = -0.15;
    taskArrow.add(arrowShaft);
    const arrowHead = new THREE.Mesh(
      new THREE.ConeGeometry(0.27, 0.45, 6),
      material
    );
    arrowHead.rotation.z = Math.PI;
    arrowHead.position.y = -0.82;
    taskArrow.add(arrowHead);
    taskArrow.visible = false;
    group.add(taskArrow);

    this.markerRing = ring;
    this.markerStem = stem;
    this.markerCrystal = crystal;
    this.taskArrow = taskArrow;
    group.visible = false;
    this.scene.add(group);
    return group;
  }

  createDirectionArrow() {
    const arrow = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: 0x85fff0,
      emissive: 0x22d9cb,
      emissiveIntensity: 2.4,
      roughness: 0.24,
      metalness: 0.18
    });

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.76, 6),
      material
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.34;
    arrow.add(shaft);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.4, 6),
      material
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.88;
    arrow.add(tip);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.035, 5, 10),
      material
    );
    ring.position.y = -0.3;
    arrow.add(ring);
    arrow.visible = false;
    return arrow;
  }

  updateMarker(deltaTime) {
    if (this.isComplete) {
      this.marker.visible = false;
      this.directionArrow.visible = false;
      return;
    }

    this.marker.visible = true;
    this.markerRing.visible = true;
    this.markerStem.visible = true;
    this.markerCrystal.visible = true;
    this.taskArrow.visible = true;
    const target = this.getMarkerTarget();
    if (target.isObject3D) {
      target.getWorldPosition(this.targetPosition);
    } else {
      this.targetPosition.copy(target);
    }

    this.markerTime += deltaTime;
    this.marker.position.set(
      this.targetPosition.x,
      this.targetPosition.y + 3.2 + Math.sin(this.markerTime * 2.4) * 0.15,
      this.targetPosition.z
    );

    this.direction.subVectors(
      this.targetPosition,
      this.robot.group.position
    );
    this.direction.y = 0;
    if (this.direction.lengthSq() > 0.001) {
      this.directionArrow.rotation.y = Math.atan2(
        this.direction.x,
        this.direction.z
      );
    }

    this.directionArrow.position.set(
      this.robot.group.position.x,
      this.robot.group.position.y + 2.9 + Math.sin(this.markerTime * 3) * 0.1,
      this.robot.group.position.z
    );
    this.directionArrow.scale.setScalar(
      1 + Math.sin(this.markerTime * 4) * 0.04
    );
    this.directionArrow.visible = true;
    this.taskArrow.rotation.y = Math.atan2(
      this.robot.group.position.x - this.targetPosition.x,
      this.robot.group.position.z - this.targetPosition.z
    );
    this.markerRing.rotation.z += deltaTime * 0.7;
    this.markerCrystal.rotation.y += deltaTime * 1.1;
  }

  updateHud() {
    const missionIndex = getMissionIndex(this.currentStep);
    const mission = missionIndex >= 0 ? MISSIONS[missionIndex] : null;
    const objective = OBJECTIVES[
      Math.min(this.currentStep, OBJECTIVES.length - 1)
    ];
    let counter;
    let title;
    let description;
    let subObjective;

    if (mission) {
      const progress = this.currentStep - mission.firstStep + 1;
      const total = mission.lastStep - mission.firstStep + 1;
      counter = `MISSION ${missionIndex + 1} OF ${MISSIONS.length}`;
      title = mission.title;
      description = mission.description;
      subObjective = `SUB-OBJECTIVE ${progress} / ${total}`;
    } else {
      counter = "ALL 3 MISSIONS COMPLETE";
      title = "FACILITY EXIT";
      description = "Open the exit gate and guide the robot out of the factory.";
      subObjective = `LEVEL OBJECTIVE ${this.currentStep - 13} / 2`;
    }

    const guidance = this.getNavigationGuidance();
    const key = [
      counter,
      title,
      description,
      subObjective,
      objective,
      guidance
    ].join("|");
    if (key === this.hudKey) {
      return;
    }

    this.hudKey = key;
    this.elements.missionCounter.textContent = counter;
    this.elements.missionTitle.textContent = title;
    this.elements.missionDescription.textContent = description;
    this.elements.step.textContent = subObjective;
    this.elements.objective.textContent = objective;
    this.elements.missionGuidance.textContent = guidance;
  }

  getNavigationGuidance() {
    const step = this.currentStep;
    const timeline = this.timeline.timeline;
    let requiredTimeline = null;
    if (PAST_REQUIRED_STEPS.has(step)) {
      requiredTimeline = "PAST";
    } else if (FUTURE_REQUIRED_STEPS.has(step)) {
      requiredTimeline = "FUTURE";
    }

    if (requiredTimeline && timeline !== requiredTimeline) {
      return `Travel to the ${requiredTimeline.toLowerCase()} at a Chrono Anchor.`;
    }

    if (step === 0) {
      return "Explore the facility; follow the arrow toward the relay.";
    }
    if (step === 1) {
      return this.world.worldState.relayInvestigated
        ? "Read the maintenance tag beside the grate."
        : "Investigate the broken relay.";
    }
    if (step === 3) {
      return this.world.worldState.fuseRecovered
        ? "Return the fuse to the relay."
        : "Recover the missing fuse by the grate.";
    }
    if (step === 6) {
      return this.world.worldState.seedRecovered
        ? "Plant the seed in the nearby soil."
        : "Recover the seed by the damaged water pipe.";
    }
    if (step === 7) {
      return "Cross the new root bridge to prove it is safe.";
    }
    if (step === 8) {
      return "Salvage the component released by the restored factory.";
    }
    if (step === 9) {
      return this.reconstruction.isEquipped
        ? "Use the Magnetic Arm on the nearby ferrous scrap."
        : "Equip the Relay Servo at the reconstruction station.";
    }
    if (step === 11) {
      return this.world.worldState.warningFound
        ? "Deliver the warning note to the maintenance engineer."
        : "Find the warning note in the maintenance area.";
    }
    if (step === 12) {
      return "Inspect the machine preserved by the warning.";
    }
    if (step === 13) {
      return "Salvage the pressure regulator from the preserved machine.";
    }
    if (step === 14) {
      return "Use the Magnetic Arm on the exit gate latch.";
    }
    if (step === 15) {
      return "Follow the cyan arrow through the exit.";
    }
    return "Follow the cyan arrow to the current objective.";
  }

  showMissionComplete(missionIndex) {
    const mission = MISSIONS[missionIndex];
    this.elements.missionToast.textContent =
      `MISSION COMPLETE · ${mission.title}`;
    this.elements.missionToast.hidden = false;
    this.missionToastTime = 3.2;
  }

  updateMissionToast(deltaTime) {
    if (this.missionToastTime <= 0) {
      return;
    }
    this.missionToastTime = Math.max(0, this.missionToastTime - deltaTime);
    if (this.missionToastTime === 0) {
      this.elements.missionToast.hidden = true;
    }
  }

  completeLevel() {
    this.isComplete = true;
    this.audio?.play("objective");
    this.audio?.play("levelComplete");
    this.marker.visible = false;
    this.directionArrow.visible = false;
    this.world.exitGate.open = true;
    this.world.exitGate.group.visible = false;
    this.elements.step.textContent = "LEVEL COMPLETE";
    this.elements.objective.textContent = "The factory is restored.";
    this.elements.missionGuidance.textContent = "";
    this.elements.missionToast.hidden = true;
    this.elements.completeScreen.hidden = false;
  }
}
