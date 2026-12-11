import * as THREE from "three";

export const TIMELINE_PAST = "PAST";
export const TIMELINE_FUTURE = "FUTURE";

const ANCHOR_DISTANCE = 3.5;
const RELAY_DISTANCE = 3.2;
const CLUE_DISTANCE = 2.4;
const FUSE_DISTANCE = 2.4;
const EVENT_DISTANCE = 2.5;
const MACHINE_DISTANCE = 4.5;
const FUSE_INSTALL_TIME = 0.75;

export class TimelineSystem {
  constructor(scene, robot, controls, world, elements, audio = null) {
    this.scene = scene;
    this.robot = robot;
    this.controls = controls;
    this.world = world;
    this.worldState = world.worldState;
    this.elements = elements;
    this.audio = audio;
    this.progression = null;

    this.timeline = TIMELINE_FUTURE;
    this.installingFuse = false;
    this.installProgress = 0;
    this.messageTime = 0;
    this.flashTime = 0;
    this.elapsedTime = 0;
    this.appliedWorldStateKey = null;
    this.lastHudKey = "";
    this.lastTimelineHud = null;
    this.lastNearAnchor = null;
    this.lastRepairPercent = -1;
    this.nearbyAnchor = null;

    this.robotPosition = new THREE.Vector3();
    this.anchorPosition = new THREE.Vector3();
    this.relayPosition = new THREE.Vector3();
    this.cluePosition = new THREE.Vector3();
    this.fusePosition = new THREE.Vector3();
    this.fuseInstallStart = new THREE.Vector3();
    this.seedPosition = new THREE.Vector3();
    this.soilPosition = new THREE.Vector3();
    this.notePosition = new THREE.Vector3();
    this.engineerPosition = new THREE.Vector3();
    this.machinePosition = new THREE.Vector3();
    this.expansionPosition = new THREE.Vector3();
    this.fuseSocketPosition = world.relayVisuals.socketPosition.clone();
    this.expansionTargets = [
      { id: "railPin", group: world.expansion.rail.pin, distance: 2.5 },
      { id: "railWorker", group: world.expansion.rail.worker.group, distance: 3.2 },
      { id: "waterValve", group: world.expansion.water.valve, distance: 3.2 },
      { id: "clockMechanism", group: world.expansion.clock.group, distance: 3.2 },
      { id: "gear", group: world.expansion.gear.group, distance: 2.5 },
      { id: "conveyor", group: world.expansion.gear.conveyor, distance: 3.2 },
      { id: "mirror", group: world.expansion.mirror.group, distance: 3.2 },
      { id: "ventObstruction", group: world.expansion.ventilation.obstruction, distance: 2.8 },
      { id: "origin", group: world.expansion.origin.group, distance: 4.2 }
    ];
    this.expansionNear = Object.fromEntries(
      this.expansionTargets.map((target) => [target.id, false])
    );

    this.worldState.currentTimeline = this.timeline;
    this.applyTimelineLook();
    this.applyWorldState();
    this.updateHud();
  }

  setProgression(progression) {
    this.progression = progression;
    this.appliedWorldStateKey = null;
  }

  getNearestAnchor() {
    let nearest = this.world.chronoAnchor.group;
    let nearestDistanceSquared = Infinity;

    for (const anchor of this.world.chronoAnchors) {
      anchor.group.getWorldPosition(this.anchorPosition);
      const distanceSquared = this.robotPosition.distanceToSquared(
        this.anchorPosition
      );
      if (distanceSquared < nearestDistanceSquared) {
        nearest = anchor.group;
        nearestDistanceSquared = distanceSquared;
      }
    }

    return nearest;
  }

  update(deltaTime) {
    this.elapsedTime += deltaTime;
    this.robot.group.getWorldPosition(this.robotPosition);
    this.world.relay.getWorldPosition(this.relayPosition);
    this.world.maintenanceClue.group.getWorldPosition(this.cluePosition);
    this.world.fuseVisuals.group.getWorldPosition(this.fusePosition);
    this.world.seedEvent.seedGroup.getWorldPosition(this.seedPosition);
    this.world.seedEvent.soilPatch.getWorldPosition(this.soilPosition);
    this.world.warningEvent.noteGroup.getWorldPosition(this.notePosition);
    this.world.warningEvent.engineer.getWorldPosition(this.engineerPosition);
    this.world.warningEvent.machine.getWorldPosition(this.machinePosition);

    this.nearbyAnchor = null;
    let nearestAnchorDistance = ANCHOR_DISTANCE;
    for (const anchor of this.world.chronoAnchors) {
      anchor.group.getWorldPosition(this.anchorPosition);
      const distance = this.robotPosition.distanceTo(this.anchorPosition);
      if (distance <= nearestAnchorDistance) {
        this.nearbyAnchor = anchor;
        nearestAnchorDistance = distance;
      }
    }
    const nearAnchor = this.nearbyAnchor !== null;
    const nearRelay =
      this.robotPosition.distanceTo(this.relayPosition) <= RELAY_DISTANCE;
    const nearClue =
      this.robotPosition.distanceTo(this.cluePosition) <= CLUE_DISTANCE;
    const nearFuse =
      this.robotPosition.distanceTo(this.fusePosition) <= FUSE_DISTANCE;
    const nearSeed =
      this.robotPosition.distanceTo(this.seedPosition) <= EVENT_DISTANCE;
    const nearSoil =
      this.robotPosition.distanceTo(this.soilPosition) <= EVENT_DISTANCE;
    const nearNote =
      this.robotPosition.distanceTo(this.notePosition) <= EVENT_DISTANCE;
    const nearEngineer =
      this.robotPosition.distanceTo(this.engineerPosition) <= EVENT_DISTANCE;
    const nearProtectedMachine =
      this.robotPosition.distanceTo(this.machinePosition) <= MACHINE_DISTANCE;
    for (const target of this.expansionTargets) {
      target.group.getWorldPosition(this.expansionPosition);
      this.expansionNear[target.id] =
        target.group.visible &&
        this.robotPosition.distanceTo(this.expansionPosition) <= target.distance;
    }

    if (this.controls.consumeTimelineSwitch()) {
      if (nearAnchor) {
        this.switchTimeline();
      } else {
        this.showMessage("A Chrono Anchor is required to shift timelines.");
      }
    }

    if (this.controls.consumeInteract()) {
      this.handleInteraction(
        nearRelay,
        nearClue,
        nearFuse,
        nearSeed,
        nearSoil,
        nearNote,
        nearEngineer,
        nearProtectedMachine
      );
      this.handleExpansionInteraction();
    }
    this.updateFuseInstallation(deltaTime, nearRelay);

    for (const anchor of this.world.chronoAnchors) {
      if (!anchor.light) {
        continue;
      }
      const isNearby = anchor === this.nearbyAnchor;
      anchor.glowMaterial.emissiveIntensity = isNearby
        ? 2.1 + Math.sin(this.elapsedTime * 4) * 0.35
        : 1.1;
      anchor.light.intensity = isNearby ? 2 : 1.2;
    }
    this.world.seedEvent.seedGlowMaterial.emissiveIntensity =
      nearSeed ? 1.5 + Math.sin(this.elapsedTime * 5) * 0.45 : 0.45;
    this.world.warningEvent.noteGlowMaterial.emissiveIntensity =
      nearNote ? 1.5 + Math.sin(this.elapsedTime * 4) * 0.4 : 0.25;

    this.applyWorldState();
    if (this.world.futureMachine.isPowered) {
      this.world.futureMachine.rotor.rotation.z += deltaTime * 1.4;
    }
    if (
      this.worldState.warningDelivered &&
      this.timeline === TIMELINE_FUTURE
    ) {
      this.world.warningEvent.rotor.rotation.z += deltaTime * 1.1;
    }
    const expansion = this.world.expansion;
    if (this.worldState.clockRestarted && this.timeline === TIMELINE_FUTURE) {
      expansion.clock.rotor.rotation.z += deltaTime * 0.8;
      expansion.clock.productionMotor.rotation.x += deltaTime * 1.4;
    }
    if (this.worldState.gearInstalled && this.timeline === TIMELINE_FUTURE) {
      expansion.gear.press.position.y =
        3.2 + Math.sin(this.elapsedTime * 2.2) * 0.18;
    }
    if (this.worldState.undergroundFutureSeen && this.timeline === TIMELINE_FUTURE) {
      expansion.ventilation.fan.rotation.z += deltaTime * 1.8;
    }
    this.updateRelayFeedback(nearRelay);

    this.updateHud(
      nearAnchor,
      nearRelay,
      nearClue,
      nearFuse,
      nearSeed,
      nearSoil,
      nearNote,
      nearEngineer,
      nearProtectedMachine,
      this.expansionNear
    );
    this.updateMessages(deltaTime);
  }

  switchTimeline() {
    if (
      this.timeline === TIMELINE_FUTURE &&
      !this.worldState.maintenanceClueFound
    ) {
      this.showMessage("Investigate the relay and read the maintenance tag before shifting.");
      return;
    }

    const factoryJustRestored =
      this.timeline === TIMELINE_PAST &&
      this.worldState.powerRelayRepaired &&
      !this.worldState.futureChangedSeen;
    const warningJustChanged =
      this.timeline === TIMELINE_PAST &&
      this.worldState.warningDelivered &&
      !this.worldState.warningFutureSeen;
    this.timeline = this.timeline === TIMELINE_PAST
      ? TIMELINE_FUTURE
      : TIMELINE_PAST;
    this.worldState.currentTimeline = this.timeline;

    if (
      this.timeline === TIMELINE_FUTURE &&
      this.worldState.powerRelayRepaired
    ) {
      this.worldState.futureChangedSeen = true;
    }
    if (this.timeline === TIMELINE_FUTURE && this.worldState.warningDelivered) {
      this.worldState.warningFutureSeen = true;
    }
    const expansionChange = this.markExpansionConsequences();

    this.applyTimelineLook();
    this.applyWorldState();
    this.triggerFlash();
    this.audio?.play("anchor");
    this.audio?.play("timeline");
    this.audio?.setTimeline(this.timeline);
    if (factoryJustRestored) {
      this.audio?.play("factoryRestored");
    }

    if (warningJustChanged) {
      this.showMessage("THE WARNING WAS HEARD · THE PRESSURE MACHINE SURVIVED");
    } else if (expansionChange) {
      this.showMessage(expansionChange);
    } else if (this.timeline === TIMELINE_FUTURE) {
      this.showMessage(this.worldState.powerRelayRepaired
        ? "THE FUTURE CHANGED · FACTORY POWER RESTORED"
        : "FUTURE · THE FACTORY REMAINS UNPOWERED");
    } else {
      this.showMessage(this.worldState.powerRelayRepaired
        ? "PAST · THE CORRECTED RELAY IS PRESERVED"
        : "PAST · BEFORE THE FACTORY WENT DARK");
    }
  }

  markExpansionConsequences() {
    if (this.timeline !== TIMELINE_FUTURE) {
      return "";
    }

    const consequences = [
      ["railwayPinDelivered", "railwayFutureSeen", "THE RAILWAY RECONNECTS · THE FAR FACTORY WING IS OPEN"],
      ["waterValveClosed", "waterFutureSeen", "THE FLOODED LOWER FACILITY DRAINS · A PASSAGE OPENS"],
      ["clockRestarted", "productionFutureSeen", "THE PRODUCTION LINE STARTS · THE NEXT SECTION IS REACHABLE"],
      ["gearInstalled", "assemblyFutureSeen", "THE ASSEMBLY MACHINE STARTS · A NEW ROUTE OPENS"],
      ["mirrorAligned", "collectorFutureSeen", "SUNLIGHT REACHES THE COLLECTOR · THE POWERED WING OPENS"],
      ["ventCleared", "undergroundFutureSeen", "THE VENTILATION CLEARS · THE UNDERGROUND ACCESS OPENS"]
    ];

    for (const [actionKey, consequenceKey, message] of consequences) {
      if (this.worldState[actionKey] && !this.worldState[consequenceKey]) {
        this.worldState[consequenceKey] = true;
        return message;
      }
    }
    return "";
  }

  handleInteraction(
    nearRelay,
    nearClue,
    nearFuse,
    nearSeed,
    nearSoil,
    nearNote,
    nearEngineer,
    nearProtectedMachine
  ) {
    const step = this.progression?.currentStep;

    if (
      this.timeline === TIMELINE_FUTURE &&
      step === 1 &&
      nearRelay &&
      this.worldState.explorationComplete &&
      !this.worldState.relayInvestigated &&
      !this.worldState.powerRelayRepaired
    ) {
      this.worldState.relayInvestigated = true;
      this.showMessage("The relay is missing a fuse. A maintenance tag lies by the nearby grate.");
      return;
    }

    if (
      this.timeline === TIMELINE_FUTURE &&
      step === 1 &&
      nearClue &&
      this.worldState.relayInvestigated &&
      !this.worldState.maintenanceClueFound
    ) {
      this.worldState.maintenanceClueFound = true;
      this.showMessage("SHIFT NOTE: A worker accidentally dropped the relay fuse through this grate.");
      return;
    }

    if (
      this.timeline === TIMELINE_PAST &&
      step === 3 &&
      nearFuse &&
      this.worldState.maintenanceClueFound &&
      !this.worldState.fuseRecovered
    ) {
      this.recoverFuse();
      return;
    }

    if (
      this.timeline === TIMELINE_PAST &&
      step === 3 &&
      nearRelay &&
      this.worldState.fuseRecovered &&
      !this.worldState.powerRelayRepaired &&
      !this.installingFuse
    ) {
      this.beginFuseInstallation();
      return;
    }

    if (
      this.timeline === TIMELINE_PAST &&
      step === 6 &&
      nearSeed &&
      !this.worldState.seedRecovered
    ) {
      this.worldState.seedRecovered = true;
      this.audio?.play("fusePickup");
      this.showMessage("SEED RECOVERED · PLANT IT IN THE PATCH OF SOIL");
      this.applyWorldState();
      return;
    }

    if (
      this.timeline === TIMELINE_PAST &&
      step === 6 &&
      nearSoil &&
      this.worldState.seedRecovered &&
      !this.worldState.seedPlanted
    ) {
      this.worldState.seedPlanted = true;
      this.showMessage("THE SEED IS PLANTED · SOMEDAY, THIS WILL CHANGE THE FACILITY");
      this.applyWorldState();
      return;
    }

    if (
      this.timeline === TIMELINE_PAST &&
      step === 11 &&
      nearNote &&
      !this.worldState.warningFound
    ) {
      this.worldState.warningFound = true;
      this.showMessage("WARNING RECOVERED · DELIVER IT TO THE MAINTENANCE ENGINEER");
      this.applyWorldState();
      return;
    }

    if (
      this.timeline === TIMELINE_PAST &&
      step === 11 &&
      nearEngineer &&
      this.worldState.warningFound &&
      !this.worldState.warningDelivered
    ) {
      this.worldState.warningDelivered = true;
      this.audio?.play("relayRepair");
      this.showMessage("THE ENGINEER RECEIVED THE WARNING · THE MACHINE CAN BE SAVED");
      this.applyWorldState();
      return;
    }

    if (
      this.timeline === TIMELINE_FUTURE &&
      step === 12 &&
      nearProtectedMachine &&
      this.worldState.warningFutureSeen &&
      !this.worldState.warningMachineInspected
    ) {
      this.worldState.warningMachineInspected = true;
      this.showMessage("THE WARNING SAVED THE PRESSURE MACHINE · A REGULATOR IS INTACT");
      this.applyWorldState();
    }
  }

  handleExpansionInteraction() {
    const step = this.progression?.currentStep;
    const state = this.worldState;
    const expansion = this.world.expansion;

    if (this.timeline === TIMELINE_PAST && step === 17 && this.expansionNear.railPin && !state.railwayPinRecovered) {
      const pin = expansion.rail.pin;
      this.robot.attachToPart("rightArm", pin);
      pin.position.set(0, -0.78, 0.3);
      pin.rotation.set(0, 0, 0);
      state.railwayPinRecovered = true;
      this.audio?.play("fusePickup");
      this.showMessage("RAILWAY PIN RECOVERED · RETURN IT TO TALI");
      this.applyWorldState();
      return;
    }

    if (
      this.timeline === TIMELINE_PAST &&
      step === 18 &&
      this.expansionNear.railWorker &&
      state.railwayPinRecovered &&
      !state.railwayPinDelivered
    ) {
      const pin = expansion.rail.pin;
      this.robot.removeAttachment("rightArm", pin);
      expansion.rail.worker.group.add(pin);
      pin.position.set(0, 0.94, 0.36);
      state.railwayPinDelivered = true;
      this.audio?.play("relayRepair");
      this.showMessage("TALI FITS THE PIN · THE RAILWAY CAN BE RESTORED");
      this.applyWorldState();
      return;
    }

    if (this.timeline === TIMELINE_PAST && step === 22 && this.expansionNear.waterValve && !state.waterValveClosed) {
      state.waterValveClosed = true;
      expansion.water.valveWheel.rotation.z = Math.PI / 2;
      this.audio?.play("relayRepair");
      this.showMessage("THE FORGOTTEN VALVE IS CLOSED");
      this.applyWorldState();
      return;
    }

    if (this.timeline === TIMELINE_PAST && step === 26 && this.expansionNear.clockMechanism && !state.clockRestarted) {
      state.clockRestarted = true;
      this.audio?.play("relayRepair");
      this.showMessage("THE CLOCKWORK TURNS AGAIN");
      this.applyWorldState();
      return;
    }

    if (this.timeline === TIMELINE_PAST && step === 30 && this.expansionNear.gear && !state.gearRecovered) {
      const gear = expansion.gear.group;
      this.robot.attachToPart("rightArm", gear);
      gear.position.set(0, -0.78, 0.3);
      gear.rotation.set(0, 0, 0);
      state.gearRecovered = true;
      this.audio?.play("fusePickup");
      this.showMessage("TINY GEAR RECOVERED · FIT IT INTO THE CONVEYOR");
      this.applyWorldState();
      return;
    }

    if (
      this.timeline === TIMELINE_PAST &&
      step === 31 &&
      this.expansionNear.conveyor &&
      state.gearRecovered &&
      !state.gearInstalled
    ) {
      const gear = expansion.gear.group;
      this.robot.removeAttachment("rightArm", gear);
      expansion.gear.conveyor.add(gear);
      gear.position.set(0, 0.42, 0);
      state.gearInstalled = true;
      this.audio?.play("relayRepair");
      this.showMessage("THE GEAR FITS · THE CONVEYOR IS READY");
      this.applyWorldState();
      return;
    }

    if (this.timeline === TIMELINE_PAST && step === 35 && this.expansionNear.mirror && !state.mirrorAligned) {
      state.mirrorAligned = true;
      expansion.mirror.panel.rotation.x = 0;
      this.audio?.play("relayRepair");
      this.showMessage("THE MIRROR CATCHES THE SUNLIGHT");
      this.applyWorldState();
      return;
    }

    if (this.timeline === TIMELINE_PAST && step === 39 && this.expansionNear.ventObstruction && !state.ventCleared) {
      state.ventCleared = true;
      this.audio?.play("salvage");
      this.showMessage("THE VENT IS CLEAR · AIR CAN REACH THE LOWER SHAFT");
      this.applyWorldState();
      return;
    }

    if (this.timeline === TIMELINE_FUTURE && step === 43 && this.expansionNear.origin && !state.originDiscovered) {
      state.originDiscovered = true;
      this.elements.originPanel.hidden = false;
      this.showMessage("THE ORIGIN AWAKENS · THE HISTORY OF THE FACILITY UNFOLDS");
      this.applyWorldState();
    }
  }

  recoverFuse() {
    const fuse = this.world.fuseVisuals.group;
    this.robot.attachToPart("rightArm", fuse);
    fuse.position.set(0, -0.78, 0.3);
    fuse.rotation.set(0, 0, 0);
    this.worldState.fuseRecovered = true;
    this.audio?.play("fusePickup");
    this.showMessage("FUSE RECOVERED · RETURN IT TO THE POWER RELAY");
    this.applyWorldState();
  }

  beginFuseInstallation() {
    const fuse = this.world.fuseVisuals.group;
    fuse.getWorldPosition(this.fusePosition);
    this.world.relay.updateMatrixWorld(true);
    this.fuseInstallStart.copy(
      this.world.relay.worldToLocal(this.fuseInstallStart.copy(this.fusePosition))
    );

    this.robot.removeAttachment("rightArm", fuse);
    this.world.relay.add(fuse);
    fuse.position.copy(this.fuseInstallStart);
    this.installingFuse = true;
    this.installProgress = 0;
  }

  updateFuseInstallation(deltaTime, nearRelay) {
    if (
      this.installingFuse &&
      (!nearRelay || this.timeline !== TIMELINE_PAST)
    ) {
      this.cancelFuseInstallation();
      return;
    }

    if (!this.installingFuse) {
      return;
    }

    this.installProgress = Math.min(
      1,
      this.installProgress + deltaTime / FUSE_INSTALL_TIME
    );
    this.world.fuseVisuals.group.position.lerpVectors(
      this.fuseInstallStart,
      this.fuseSocketPosition,
      this.installProgress
    );

    if (this.installProgress >= 1) {
      this.installingFuse = false;
      this.installProgress = 0;
      this.worldState.powerRelayRepaired = true;
      this.audio?.play("relayRepair");
      this.showMessage("THE FUSE CLICKS INTO PLACE · THE FUTURE CAN CHANGE");
      this.applyWorldState();
    }
  }

  cancelFuseInstallation() {
    const fuse = this.world.fuseVisuals.group;
    this.world.relay.remove(fuse);
    this.robot.attachToPart("rightArm", fuse);
    fuse.position.set(0, -0.78, 0.3);
    fuse.rotation.set(0, 0, 0);
    this.installingFuse = false;
    this.installProgress = 0;
  }

  applyTimelineLook() {
    const isPast = this.timeline === TIMELINE_PAST;
    const skyColor = isPast ? 0xb5b39f : 0x77847e;
    this.scene.background.setHex(skyColor);
    this.scene.fog.color.setHex(skyColor);
    this.scene.fog.near = isPast ? 52 : 36;
    this.scene.fog.far = isPast ? 300 : 270;

    const palette = isPast
      ? {
          ground: 0x586454,
          path: 0x898372,
          concrete: 0x87938c,
          paleConcrete: 0xb1b5a7,
          darkMetal: 0x3c514d,
          metal: 0x778783,
          rust: 0x92755a
        }
      : {
          ground: 0x35433e,
          path: 0x696657,
          concrete: 0x59645f,
          paleConcrete: 0x747970,
          darkMetal: 0x283633,
          metal: 0x52615d,
          rust: 0x795b43
        };
    for (const [materialName, color] of Object.entries(palette)) {
      this.world.materials[materialName].color.setHex(color);
    }
    this.world.materials.energy.emissiveIntensity = isPast ? 2.8 : 2.3;

    this.world.lighting.sun.color.setHex(isPast ? 0xffe6bd : 0xffc28f);
    this.world.lighting.sun.intensity = isPast ? 2.7 : 2.9;
    this.world.lighting.hemisphere.intensity = isPast ? 2.15 : 1.55;
    this.world.lighting.coolRim.intensity = isPast ? 1.05 : 0.85;
  }

  applyWorldState() {
    const worldStateKey = [
      this.timeline,
      this.worldState.powerRelayRepaired,
      this.worldState.maintenanceClueFound,
      this.worldState.fuseRecovered,
      this.worldState.rootBridgeCrossed,
      this.worldState.seedRecovered,
      this.worldState.seedPlanted,
      this.worldState.warningFound,
      this.worldState.warningDelivered,
      this.worldState.warningFutureSeen,
      this.worldState.warningMachineInspected,
      this.worldState.railwayPinRecovered,
      this.worldState.railwayPinDelivered,
      this.worldState.railwayFutureSeen,
      this.worldState.railwayCrossed,
      this.worldState.waterValveClosed,
      this.worldState.waterFutureSeen,
      this.worldState.lowerFacilityCrossed,
      this.worldState.clockRestarted,
      this.worldState.productionFutureSeen,
      this.worldState.productionLineCrossed,
      this.worldState.gearRecovered,
      this.worldState.gearInstalled,
      this.worldState.assemblyFutureSeen,
      this.worldState.assemblyRouteCrossed,
      this.worldState.mirrorAligned,
      this.worldState.collectorFutureSeen,
      this.worldState.collectorRouteCrossed,
      this.worldState.ventCleared,
      this.worldState.undergroundFutureSeen,
      this.worldState.undergroundCrossed,
      this.worldState.originDiscovered,
      this.worldState.originChoice,
      this.world.futureSalvage.collected,
      this.world.warningEvent.component.collected,
      this.progression?.currentStep ?? -1
    ].join("|");
    if (worldStateKey === this.appliedWorldStateKey) {
      return;
    }

    const repaired = this.worldState.powerRelayRepaired;
    const isPast = this.timeline === TIMELINE_PAST;
    const futurePowered = repaired && !isPast;
    const factoryPowered = isPast || futurePowered;
    const relayPowered = isPast || repaired;

    this.world.relayVisuals.glow.intensity = repaired
      ? 3.5
      : isPast
        ? 0.45
        : 0;
    this.world.relayVisuals.statusMaterial.color.setHex(
      relayPowered ? 0x8ff7e9 : 0xf0a16c
    );
    this.world.relayVisuals.statusMaterial.emissive.setHex(
      relayPowered ? 0x25bcb1 : 0xc6532f
    );
    this.world.relayVisuals.statusMaterial.emissiveIntensity = repaired
      ? 2.2
      : relayPowered
        ? 1.55
        : 0.7;
    this.world.relayVisuals.socketMaterial.emissiveIntensity = repaired
      ? 2.1
      : isPast
        ? 0.9
        : 0.12;

    this.world.powerGrid.cableMaterial.emissiveIntensity =
      factoryPowered ? 2.2 : 0.02;
    for (const indicator of this.world.powerGrid.indicators) {
      indicator.material.emissiveIntensity = factoryPowered ? 3.2 : 0.03;
    }

    this.world.futureMachine.isPowered = factoryPowered;
    this.world.futureMachine.statusMaterial.emissiveIntensity =
      factoryPowered ? 3.4 : 0.02;
    this.world.futureMachine.light.intensity = factoryPowered ? 4.5 : 0;

    const fuseAtGrate =
      isPast &&
      this.worldState.maintenanceClueFound &&
      !this.worldState.fuseRecovered;
    this.world.fuseVisuals.group.visible =
      fuseAtGrate || this.worldState.fuseRecovered || repaired;

    const salvageAvailable = futurePowered && !this.world.futureSalvage.collected;
    this.world.futureSalvage.available =
      salvageAvailable &&
      this.worldState.rootBridgeCrossed &&
      !isPast;
    this.world.futureSalvage.group.visible = this.world.futureSalvage.available;

    const seedEvent = this.world.seedEvent;
    seedEvent.seedGroup.visible =
      isPast &&
      this.progression?.currentStep === 6 &&
      !this.worldState.seedRecovered;
    seedEvent.sprout.visible = isPast && this.worldState.seedPlanted;
    seedEvent.gapVisual.visible = !isPast && !this.worldState.seedPlanted;
    seedEvent.pastCatwalk.visible = isPast;
    seedEvent.rootBridge.visible = !isPast && this.worldState.seedPlanted;
    seedEvent.tree.visible = !isPast && this.worldState.seedPlanted;

    const warningEvent = this.world.warningEvent;
    warningEvent.noteGroup.visible =
      isPast &&
      this.progression?.currentStep === 11 &&
      !this.worldState.warningFound;
    warningEvent.engineer.visible =
      isPast && this.progression?.currentStep === 11;
    warningEvent.machine.visible = !isPast;
    warningEvent.destroyedParts.visible = !this.worldState.warningDelivered;
    warningEvent.savedParts.visible = this.worldState.warningDelivered;
    warningEvent.component.available =
      this.worldState.warningFutureSeen &&
      this.worldState.warningMachineInspected &&
      this.progression?.currentStep === 13 &&
      !isPast &&
      !warningEvent.component.collected;
    warningEvent.component.group.visible = warningEvent.component.available;

    const expansion = this.world.expansion;
    const step = this.progression?.currentStep;
    expansion.rail.pin.visible =
      (isPast && step === 17 && !this.worldState.railwayPinRecovered) ||
      (this.worldState.railwayPinRecovered &&
        !this.worldState.railwayPinDelivered) ||
      (isPast && step === 18 && this.worldState.railwayPinDelivered);
    expansion.rail.worker.group.visible =
      isPast && step === 18 && !this.worldState.railwayPinDelivered;
    expansion.rail.bridge.visible =
      !isPast && this.worldState.railwayFutureSeen;

    expansion.water.valve.visible =
      isPast && step === 22 && !this.worldState.waterValveClosed;
    expansion.water.floodedArea.visible =
      !(this.worldState.waterFutureSeen && !isPast);
    expansion.water.dryPassage.visible =
      this.worldState.waterFutureSeen && !isPast;

    expansion.clock.group.visible = true;
    expansion.clock.productionLine.visible =
      this.worldState.productionFutureSeen && !isPast;

    expansion.gear.group.visible =
      (isPast && step === 30 && !this.worldState.gearRecovered) ||
      (this.worldState.gearRecovered && !this.worldState.gearInstalled);
    expansion.gear.conveyor.visible =
      (isPast && step === 31) ||
      (this.worldState.assemblyFutureSeen && !isPast);
    expansion.gear.installedGear.visible = this.worldState.gearInstalled;
    expansion.gear.route.visible =
      this.worldState.assemblyFutureSeen && !isPast;

    expansion.mirror.group.visible =
      isPast && step === 35 && !this.worldState.mirrorAligned;
    expansion.mirror.collector.visible = !isPast;
    expansion.mirror.collectorMaterial.emissiveIntensity =
      this.worldState.collectorFutureSeen && !isPast ? 2.2 : 0.04;
    expansion.mirror.sunlightBeam.visible =
      this.worldState.collectorFutureSeen && !isPast;

    expansion.ventilation.obstruction.visible =
      isPast && step === 39 && !this.worldState.ventCleared;
    expansion.ventilation.fan.visible = !isPast;
    expansion.ventilation.passage.visible =
      this.worldState.undergroundFutureSeen && !isPast;

    const gateFlags = [
      this.worldState.railwayFutureSeen,
      this.worldState.waterFutureSeen,
      this.worldState.productionFutureSeen,
      this.worldState.assemblyFutureSeen,
      this.worldState.collectorFutureSeen,
      this.worldState.undergroundFutureSeen
    ];
    expansion.gates.forEach((gate, index) => {
      gate.open = gateFlags[index] && !isPast;
      gate.closedPanel.visible = !gate.open;
    });

    expansion.origin.group.visible =
      !isPast && step >= 42;
    for (const [choice, group] of Object.entries(expansion.origin.outcomes)) {
      group.visible = this.worldState.originChoice === choice;
    }
    this.appliedWorldStateKey = worldStateKey;
  }

  updateRelayFeedback(nearRelay) {
    if (
      this.timeline !== TIMELINE_FUTURE ||
      this.worldState.powerRelayRepaired
    ) {
      return;
    }

    const pulse = 0.5 + Math.sin(this.elapsedTime * 3.4) * 0.5;
    this.world.relayVisuals.statusMaterial.emissiveIntensity =
      0.62 + pulse * (nearRelay ? 0.7 : 0.18);
    this.world.relayVisuals.socketMaterial.emissiveIntensity =
      nearRelay ? 0.35 + pulse * 0.35 : 0.12;
  }

  updateHud(
    nearAnchor = false,
    nearRelay = false,
    nearClue = false,
    nearFuse = false,
    nearSeed = false,
    nearSoil = false,
    nearNote = false,
    nearEngineer = false,
    nearProtectedMachine = false,
    expansionNear = {}
  ) {
    const step = this.progression?.currentStep;
    if (this.lastTimelineHud !== this.timeline) {
      this.elements.indicator.textContent = this.timeline;
      this.elements.indicator.dataset.timeline = this.timeline.toLowerCase();
      this.lastTimelineHud = this.timeline;
    }
    if (this.lastNearAnchor !== nearAnchor) {
      this.elements.anchorIcon.classList.toggle("is-nearby", nearAnchor);
      this.lastNearAnchor = nearAnchor;
    }

    let prompt = "";
    let panelTitle = "";
    let panelDescription = "";
    let panelPrompt = "";

    if (nearAnchor) {
      if (
        this.timeline === TIMELINE_FUTURE &&
        !this.worldState.maintenanceClueFound
      ) {
        prompt = "Investigate the relay and maintenance tag before shifting";
      } else {
        const nextTimeline = this.timeline === TIMELINE_PAST
          ? TIMELINE_FUTURE
          : TIMELINE_PAST;
        prompt = `F  ·  Shift to ${nextTimeline}`;
      }
    } else if (
      this.timeline === TIMELINE_PAST &&
      step === 6 &&
      nearSeed &&
      !this.worldState.seedRecovered
    ) {
      prompt = "E  ·  Recover the forgotten seed";
      panelTitle = "The Forgotten Seed";
      panelDescription = "A small seed rests beneath the leaking pipe, near a patch of soil.";
      panelPrompt = "Press E to recover it.";
    } else if (
      this.timeline === TIMELINE_PAST &&
      step === 6 &&
      nearSoil &&
      this.worldState.seedRecovered &&
      !this.worldState.seedPlanted
    ) {
      prompt = "E  ·  Plant the seed";
      panelTitle = "A Patch of Soil";
      panelDescription = "The seed can take root here beside the damaged water pipe.";
      panelPrompt = "Press E to plant it.";
    } else if (
      this.timeline === TIMELINE_PAST &&
      step === 11 &&
      nearNote &&
      !this.worldState.warningFound
    ) {
      prompt = "E  ·  Recover the warning note";
      panelTitle = "The Forgotten Warning";
      panelDescription = "A maintenance note warns that pressure line four is unsafe.";
      panelPrompt = "Press E to pick it up and deliver it to the engineer.";
    } else if (
      this.timeline === TIMELINE_PAST &&
      step === 11 &&
      nearEngineer &&
      this.worldState.warningFound &&
      !this.worldState.warningDelivered
    ) {
      prompt = "E  ·  Deliver the warning";
      panelTitle = "Maintenance Engineer";
      panelDescription = "The engineer is preparing to test the machine on pressure line four.";
      panelPrompt = "Press E to hand over the warning.";
    } else if (
      this.timeline === TIMELINE_FUTURE &&
      step === 12 &&
      nearProtectedMachine &&
      this.worldState.warningFutureSeen &&
      !this.worldState.warningMachineInspected
    ) {
      prompt = "E  ·  Inspect the protected machine";
      panelTitle = "Pressure Machine · Preserved";
      panelDescription = "The warning prevented the line from rupturing. Its pressure regulator survived.";
      panelPrompt = "Press E to inspect the intact machine.";
    } else if (
      this.timeline === TIMELINE_PAST &&
      step === 3 &&
      nearFuse &&
      this.worldState.maintenanceClueFound &&
      !this.worldState.fuseRecovered
    ) {
      prompt = "E  ·  Recover the missing fuse";
      panelTitle = "Missing Relay Fuse";
      panelDescription = "A dropped fuse lies beside the grate. It fits the relay's empty socket.";
      panelPrompt = "Press E to recover the fuse.";
    } else if (
      this.timeline === TIMELINE_FUTURE &&
      step === 1 &&
      nearClue &&
      this.worldState.relayInvestigated &&
      !this.worldState.maintenanceClueFound
    ) {
      prompt = "E  ·  Read the maintenance tag";
      panelTitle = "Maintenance Tag";
      panelDescription = "A stained shift note is fixed to a small marker beside the grate.";
      panelPrompt = "Press E to read the note.";
    } else if (
      step <= 3 &&
      nearRelay &&
      !this.worldState.powerRelayRepaired
    ) {
      panelTitle = "Broken Power Relay";
      if (this.timeline === TIMELINE_FUTURE) {
        panelDescription = "The relay is missing a fuse. A maintenance tag is visible near the floor grate.";
        panelPrompt = !this.worldState.explorationComplete
          ? "Explore the facility to reach the relay."
          : this.worldState.relayInvestigated
            ? "Follow the maintenance trail to the grate."
            : "Press E to investigate the relay.";
        if (
          this.worldState.explorationComplete &&
          !this.worldState.relayInvestigated
        ) {
          prompt = "E  ·  Investigate the broken relay";
        }
      } else if (this.worldState.fuseRecovered) {
        panelDescription = "The recovered fuse matches the relay's empty socket.";
        panelPrompt = this.installingFuse
          ? "Seating the fuse in the relay..."
          : "Press E to install the missing fuse.";
        if (!this.installingFuse) {
          prompt = "E  ·  Install the missing fuse";
        }
      } else {
        panelDescription = "The relay is missing its fuse. Search beside the nearby floor grate.";
        panelPrompt = "Recover the fuse before returning here.";
      }
    } else if (
      step <= 4 &&
      nearRelay &&
      this.worldState.powerRelayRepaired
    ) {
      panelTitle = "Power Relay Restored";
      panelDescription = "The missing fuse is back in its socket.";
      panelPrompt = "The relay is working.";
    }

    if (!prompt && !panelTitle) {
      const eventPrompt = this.getExpansionPrompt(step, expansionNear);
      if (eventPrompt) {
        prompt = eventPrompt.prompt;
        panelTitle = eventPrompt.title;
        panelDescription = eventPrompt.description;
        panelPrompt = eventPrompt.panelPrompt;
      }
    }

    const hudKey = [
      step,
      this.timeline,
      prompt,
      panelTitle,
      panelDescription,
      panelPrompt,
      this.installingFuse
    ].join("|");
    if (hudKey !== this.lastHudKey) {
      this.elements.prompt.textContent = prompt;
      const showPanel = panelTitle !== "";
      this.elements.repairPanel.hidden = !showPanel;
      this.elements.repairPanel.setAttribute(
        "aria-hidden",
        String(!showPanel)
      );
      this.elements.repairTitle.textContent = panelTitle;
      this.elements.repairDescription.textContent = panelDescription;
      this.elements.repairPrompt.textContent = panelPrompt;
      this.elements.repairProgressSection.hidden = !this.installingFuse;
      this.lastHudKey = hudKey;
    }

    const repairPercent = Math.round(this.installProgress * 100);
    if (repairPercent !== this.lastRepairPercent) {
      this.elements.repairProgressBar.style.width = `${repairPercent}%`;
      this.elements.repairProgressTrack.setAttribute(
        "aria-valuenow",
        String(repairPercent)
      );
      this.lastRepairPercent = repairPercent;
    }
  }

  getExpansionPrompt(step, near) {
    if (this.timeline === TIMELINE_PAST) {
      if (step === 17 && near.railPin) {
        return {
          prompt: "E  ·  Recover the railway pin",
          title: "Missing Railway Pin",
          description: "A small rail pin fell beside the abandoned junction.",
          panelPrompt: "Press E to pick it up."
        };
      }
      if (step === 18 && near.railWorker && this.worldState.railwayPinRecovered) {
        return {
          prompt: "E  ·  Return the pin to Tali",
          title: "Tali · Rail Crew",
          description: "Tali can reconnect the broken track with the missing pin.",
          panelPrompt: "Press E to hand over the railway pin."
        };
      }
      if (step === 22 && near.waterValve) {
        return {
          prompt: "E  ·  Close the water valve",
          title: "Forgotten Water Valve",
          description: "Closing this valve can stop the water feeding the lower facility.",
          panelPrompt: "Press E to turn the valve shut."
        };
      }
      if (step === 26 && near.clockMechanism) {
        return {
          prompt: "E  ·  Restart the clock mechanism",
          title: "Stopped Clock",
          description: "The small clockwork drive is jammed but still repairable.",
          panelPrompt: "Press E to restart the mechanism."
        };
      }
      if (step === 30 && near.gear) {
        return {
          prompt: "E  ·  Recover the missing gear",
          title: "One Missing Tooth",
          description: "A tiny gear has fallen beside the silent conveyor.",
          panelPrompt: "Press E to pick it up."
        };
      }
      if (step === 31 && near.conveyor && this.worldState.gearRecovered) {
        return {
          prompt: "E  ·  Return the gear to the conveyor",
          title: "Conveyor Gear Socket",
          description: "The recovered gear fits the empty drive socket.",
          panelPrompt: "Press E to fit the gear into place."
        };
      }
      if (step === 35 && near.mirror) {
        return {
          prompt: "E  ·  Adjust the mirror",
          title: "Sun Mirror",
          description: "A small angle change can direct sunlight onto the energy collector.",
          panelPrompt: "Press E to align the mirror."
        };
      }
      if (step === 39 && near.ventObstruction) {
        return {
          prompt: "E  ·  Clear the ventilation obstruction",
          title: "Blocked Vent",
          description: "Broken panels are stopping airflow into the lower facility.",
          panelPrompt: "Press E to remove the debris."
        };
      }
      return null;
    }

    if (
      this.timeline === TIMELINE_FUTURE &&
      step === 43 &&
      near.origin &&
      !this.worldState.originDiscovered
    ) {
      return {
        prompt: "E  ·  Speak with The Origin",
        title: "The Origin",
        description: "The central intelligence is waiting for a final question.",
        panelPrompt: "Press E to hear the truth."
      };
    }
    return null;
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
    this.messageTime = 3.2;
  }

  updateMessages(deltaTime) {
    if (this.messageTime > 0) {
      this.messageTime = Math.max(0, this.messageTime - deltaTime);
      if (this.messageTime === 0) {
        this.elements.message.hidden = true;
      }
    }

    if (this.flashTime > 0) {
      this.flashTime = Math.max(0, this.flashTime - deltaTime);
      if (this.flashTime === 0) {
        this.elements.flash.classList.remove("is-active");
      }
    }
  }
}
