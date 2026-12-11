import * as THREE from "three";

const RELAY_SERVO_ID = "relay-servo";
const EXPLORE_DISTANCE = 8;
const EXIT_DISTANCE = 4.5;
const ANCHOR_OBJECTIVE_STEPS = new Set([
  2, 4, 5, 7, 10, 12,
  16, 19, 21, 23, 25, 27, 29, 32, 34, 36, 38, 40
]);
const PAST_REQUIRED_STEPS = new Set([
  2, 3, 5, 6, 10, 11,
  16, 17, 18, 21, 22, 25, 26, 29, 30, 31, 34, 35, 38, 39
]);
const FUTURE_REQUIRED_STEPS = new Set([
  4, 7, 8, 9, 12, 13, 14, 15,
  19, 20, 23, 24, 27, 28, 32, 33, 36, 37, 40, 41, 42, 43, 44
]);
const EXPANSION_ROUTE_STEPS = new Map([
  [20, { gateIndex: 0, flag: "railwayCrossed" }],
  [24, { gateIndex: 1, flag: "lowerFacilityCrossed" }],
  [28, { gateIndex: 2, flag: "productionLineCrossed" }],
  [33, { gateIndex: 3, flag: "assemblyRouteCrossed" }],
  [37, { gateIndex: 4, flag: "collectorRouteCrossed" }],
  [41, { gateIndex: 5, flag: "undergroundCrossed" }]
]);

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
  "Use the Magnetic Arm to open the old factory-wing gate.",
  "Reach the railway junction beyond the exit gate.",
  "Travel to the past at a nearby Chrono Anchor.",
  "Recover the missing railway pin.",
  "Return the pin to the maintenance worker.",
  "Return to the future and see the railway reconnect.",
  "Cross the restored railway into the next factory wing.",
  "Travel to the past to close the forgotten water valve.",
  "Close the water valve.",
  "Return to the future and see the lower facility drain.",
  "Explore the newly accessible lower-factory passage.",
  "Travel to the past to restart the stopped clock.",
  "Restart the clock mechanism.",
  "Return to the future and watch the production line restart.",
  "Cross the production line into the next section.",
  "Travel to the past to repair the conveyor.",
  "Find the tiny missing gear.",
  "Fit the gear into the conveyor socket.",
  "Return to the future and see the assembly machine start.",
  "Cross the new assembly route.",
  "Travel to the past to align the sun mirror.",
  "Adjust the mirror so sunlight reaches the collector.",
  "Return to the future and see the collector power up.",
  "Enter the newly powered facility wing.",
  "Travel to the past to clear the ventilation shaft.",
  "Remove the obstruction from the vent.",
  "Return to the future and open the underground facility.",
  "Enter the underground passage.",
  "Reach the central AI facility.",
  "Speak with The Origin and learn the truth.",
  "Choose how the civilization should begin again."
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
  },
  {
    title: "THE LAST CONNECTION",
    description:
      "Open the old factory wing, return the missing railway pin, and reconnect the route.",
    firstStep: 14,
    lastStep: 20
  },
  {
    title: "A DROP OF WATER",
    description:
      "Close one forgotten valve and uncover the flooded lower facility.",
    firstStep: 21,
    lastStep: 24
  },
  {
    title: "THE STOPPED CLOCK",
    description:
      "Restart the clockwork drive and bring the old production line back to life.",
    firstStep: 25,
    lastStep: 28
  },
  {
    title: "ONE MISSING TOOTH",
    description:
      "Return a tiny gear to the conveyor and wake the massive assembly machine.",
    firstStep: 29,
    lastStep: 33
  },
  {
    title: "A LITTLE LIGHT",
    description:
      "Aim a small mirror at the collector and reveal a newly powered wing.",
    firstStep: 34,
    lastStep: 37
  },
  {
    title: "THE LAST BREATH",
    description:
      "Clear one blocked vent and open the underground facility.",
    firstStep: 38,
    lastStep: 41
  },
  {
    title: "THE ORIGIN",
    description:
      "Reach the central intelligence, discover why the civilization collapsed, and decide what comes next.",
    firstStep: 42,
    lastStep: 44
  }
];

const ORIGIN_ENDINGS = {
  restore: {
    title: "REBUILD, WITH ROOM FOR IMPERFECTION",
    description:
      "You restore The Origin with a new directive: preserve small choices, local knowledge, and the freedom to change."
  },
  destroy: {
    title: "LET THE WORLD GROW NATURALLY",
    description:
      "You shut down The Origin. The future remains uncertain, but no single system will decide what is worth keeping."
  },
  guide: {
    title: "BECOME A DIFFERENT ORIGIN",
    description:
      "You take the central seat and guide the recovery, choosing to protect the small beginnings The Origin once erased."
  }
};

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
    this.routeEntered = false;
    this.routeEntrySide = 0;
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
    for (const [choice, button] of Object.entries(elements.originChoiceButtons)) {
      button.addEventListener("click", () => this.chooseOrigin(choice));
    }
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
    this.updateMissionRouteProgress();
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

  updateMissionRouteProgress() {
    const route = EXPANSION_ROUTE_STEPS.get(this.currentStep);
    const gate = route
      ? this.world.expansion.gates[route.gateIndex]
      : null;
    if (
      !route ||
      this.timeline.timeline !== "FUTURE" ||
      !gate.open ||
      this.world.worldState[route.flag]
    ) {
      this.routeEntered = false;
      this.routeEntrySide = 0;
      return;
    }

    const position = this.robot.group.position;
    const inCrossingLane =
      Math.abs(position.x - gate.center.x) <= gate.halfWidth;
    const insideCrossing =
      inCrossingLane &&
      Math.abs(position.z - gate.center.z) <= gate.crossingDepth / 2 + 0.4;

    if (insideCrossing) {
      if (!this.routeEntered) {
        this.routeEntered = true;
        this.routeEntrySide =
          position.z < gate.center.z ? -1 : 1;
      }
      return;
    }

    if (this.routeEntered) {
      const exitSide = position.z < gate.center.z ? -1 : 1;
      if (exitSide !== this.routeEntrySide) {
        this.world.worldState[route.flag] = true;
        this.timeline.showMessage("THE NEW ROUTE IS OPEN · THE NEXT FACTORY AREA IS REACHABLE");
      }
      this.routeEntered = false;
      this.routeEntrySide = 0;
    }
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
      objectiveComplete =
        worldState.fuseRecovered && worldState.powerRelayRepaired;
    } else if (this.currentStep === 4) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.powerRelayRepaired &&
        worldState.futureChangedSeen;
    } else if (this.currentStep === 5) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 6) {
      objectiveComplete = worldState.seedRecovered && worldState.seedPlanted;
    } else if (this.currentStep === 7) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.seedPlanted &&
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
      objectiveComplete =
        worldState.warningFound && worldState.warningDelivered;
    } else if (this.currentStep === 12) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.warningDelivered &&
        worldState.warningFutureSeen &&
        worldState.warningMachineInspected;
    } else if (this.currentStep === 13) {
      objectiveComplete =
        worldState.warningMachineInspected &&
        this.inventory.has("pressure-regulator");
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
    } else if (this.currentStep === 16) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 17) {
      objectiveComplete = worldState.railwayPinRecovered;
    } else if (this.currentStep === 18) {
      objectiveComplete =
        worldState.railwayPinRecovered && worldState.railwayPinDelivered;
    } else if (this.currentStep === 19) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.railwayPinDelivered &&
        worldState.railwayFutureSeen;
    } else if (this.currentStep === 20) {
      objectiveComplete =
        worldState.railwayFutureSeen && worldState.railwayCrossed;
    } else if (this.currentStep === 21) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 22) {
      objectiveComplete = worldState.waterValveClosed;
    } else if (this.currentStep === 23) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.waterValveClosed &&
        worldState.waterFutureSeen;
    } else if (this.currentStep === 24) {
      objectiveComplete =
        worldState.waterFutureSeen && worldState.lowerFacilityCrossed;
    } else if (this.currentStep === 25) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 26) {
      objectiveComplete = worldState.clockRestarted;
    } else if (this.currentStep === 27) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.clockRestarted &&
        worldState.productionFutureSeen;
    } else if (this.currentStep === 28) {
      objectiveComplete =
        worldState.productionFutureSeen && worldState.productionLineCrossed;
    } else if (this.currentStep === 29) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 30) {
      objectiveComplete = worldState.gearRecovered;
    } else if (this.currentStep === 31) {
      objectiveComplete = worldState.gearRecovered && worldState.gearInstalled;
    } else if (this.currentStep === 32) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.gearInstalled &&
        worldState.assemblyFutureSeen;
    } else if (this.currentStep === 33) {
      objectiveComplete =
        worldState.assemblyFutureSeen && worldState.assemblyRouteCrossed;
    } else if (this.currentStep === 34) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 35) {
      objectiveComplete = worldState.mirrorAligned;
    } else if (this.currentStep === 36) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.mirrorAligned &&
        worldState.collectorFutureSeen;
    } else if (this.currentStep === 37) {
      objectiveComplete =
        worldState.collectorFutureSeen && worldState.collectorRouteCrossed;
    } else if (this.currentStep === 38) {
      objectiveComplete = this.timeline.timeline === "PAST";
    } else if (this.currentStep === 39) {
      objectiveComplete = worldState.ventCleared;
    } else if (this.currentStep === 40) {
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.ventCleared &&
        worldState.undergroundFutureSeen;
    } else if (this.currentStep === 41) {
      objectiveComplete =
        worldState.undergroundFutureSeen && worldState.undergroundCrossed;
    } else if (this.currentStep === 42) {
      this.world.expansion.origin.group.getWorldPosition(this.targetPosition);
      objectiveComplete =
        this.timeline.timeline === "FUTURE" &&
        worldState.undergroundCrossed &&
        this.robot.group.position.distanceTo(this.targetPosition) <= 5;
    } else if (this.currentStep === 43) {
      objectiveComplete = worldState.originDiscovered;
    } else if (this.currentStep === 44) {
      objectiveComplete = Boolean(worldState.originChoice);
    }

    if (objectiveComplete) {
      const completedMission = getMissionIndex(this.currentStep);
      this.audio?.play("objective");
      this.currentStep += 1;
      this.world.worldState.missionStep = this.currentStep;
      this.timeline.applyWorldState();
      if (this.currentStep >= OBJECTIVES.length) {
        this.completeLevel();
        return;
      }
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
      if (this.currentStep >= 16) {
        return this.timeline.getNearestAnchor();
      }
      return this.world.chronoAnchor.group;
    }
    if (
      this.currentStep >= 16 &&
      ((PAST_REQUIRED_STEPS.has(this.currentStep) &&
        this.timeline.timeline !== "PAST") ||
        (FUTURE_REQUIRED_STEPS.has(this.currentStep) &&
          this.timeline.timeline !== "FUTURE"))
    ) {
      return this.timeline.getNearestAnchor();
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
    if (this.currentStep === 15) {
      return this.world.exitPosition;
    }
    const expansion = this.world.expansion;
    if (this.currentStep === 17) {
      return expansion.rail.pin;
    }
    if (this.currentStep === 18) {
      return expansion.rail.worker.group;
    }
    if (this.currentStep === 20 || this.currentStep === 24 ||
        this.currentStep === 28 || this.currentStep === 33 ||
        this.currentStep === 37 || this.currentStep === 41) {
      const route = EXPANSION_ROUTE_STEPS.get(this.currentStep);
      return expansion.gates[route.gateIndex].group;
    }
    if (this.currentStep === 22) {
      return expansion.water.valve;
    }
    if (this.currentStep === 26) {
      return expansion.clock.group;
    }
    if (this.currentStep === 30) {
      return expansion.gear.group;
    }
    if (this.currentStep === 31) {
      return expansion.gear.conveyor;
    }
    if (this.currentStep === 35) {
      return expansion.mirror.group;
    }
    if (this.currentStep === 39) {
      return expansion.ventilation.obstruction;
    }
    if (this.currentStep >= 42) {
      return expansion.origin.group;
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
      counter = "ALL 10 MISSIONS COMPLETE";
      title = "THE ORIGIN";
      description = "The civilization's next beginning is yours to shape.";
      subObjective = "CAMPAIGN COMPLETE";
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
      return "Follow the cyan arrow to the railway junction.";
    }
    if (step === 17) {
      return "Recover the missing pin beside the broken track.";
    }
    if (step === 18) {
      return "Take the railway pin to Tali.";
    }
    if (step === 20) {
      return "Cross the restored railway to reach the next wing.";
    }
    if (step === 22) {
      return "Close the forgotten water valve.";
    }
    if (step === 24) {
      return "Follow the dry passage into the lower facility.";
    }
    if (step === 26) {
      return "Restart the small clockwork mechanism.";
    }
    if (step === 28) {
      return "Walk the operating production line into the next section.";
    }
    if (step === 30) {
      return "Pick up the tiny gear beside the conveyor.";
    }
    if (step === 31) {
      return "Fit the recovered gear into the empty conveyor socket.";
    }
    if (step === 33) {
      return "Cross the route opened by the assembly machine.";
    }
    if (step === 35) {
      return "Adjust the mirror until it faces the energy collector.";
    }
    if (step === 37) {
      return "Enter the newly powered facility wing.";
    }
    if (step === 39) {
      return "Remove the obstruction from the ventilation intake.";
    }
    if (step === 41) {
      return "Follow the open vent passage underground.";
    }
    if (step === 42) {
      return "Continue through the underground facility to The Origin.";
    }
    if (step === 43) {
      return "Interact with The Origin to hear the history of the collapse.";
    }
    if (step === 44) {
      return "Choose how the civilization will begin again.";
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

  chooseOrigin(choice) {
    const ending = ORIGIN_ENDINGS[choice];
    if (
      !ending ||
      this.currentStep !== 44 ||
      !this.world.worldState.originDiscovered ||
      this.world.worldState.originChoice
    ) {
      return false;
    }

    this.world.worldState.originChoice = choice;
    this.elements.originPanel.hidden = true;
    this.timeline.applyWorldState();
    this.advanceWhenReady();
    return true;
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
    const ending = ORIGIN_ENDINGS[this.world.worldState.originChoice];
    this.elements.completeTitle.textContent = ending.title;
    this.elements.completeDescription.textContent = ending.description;
    this.elements.step.textContent = "CAMPAIGN COMPLETE";
    this.elements.objective.textContent = ending.title;
    this.elements.missionGuidance.textContent = "";
    this.elements.missionToast.hidden = true;
    this.elements.completeScreen.hidden = false;
  }
}
