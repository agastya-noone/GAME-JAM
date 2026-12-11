import * as THREE from "three";

const TALK_DISTANCE = 3.2;
const MISSION_ACTION_STEPS = new Set([
  1, 3, 6, 11, 12, 17, 18, 22, 26, 30, 31, 35, 39, 43
]);

export class CharacterDialogue {
  constructor(robot, controls, world, progression, interactions, elements) {
    this.robot = robot;
    this.controls = controls;
    this.world = world;
    this.progression = progression;
    this.interactions = interactions;
    this.elements = elements;

    this.nearbyCharacter = null;
    this.wasInteractHeld = false;
    this.elapsedTime = 0;
    this.dialogueTime = 0;
    this.promptText = "";
    this.worldPosition = new THREE.Vector3();
    this.elements.dialogueClose.addEventListener("click", () => {
      this.hideDialogue();
    });
  }

  handleInput() {
    const interactHeld = this.controls.isKeyDown("e");
    const pressedThisFrame = interactHeld && !this.wasInteractHeld;
    this.wasInteractHeld = interactHeld;
    if (!pressedThisFrame || !this.nearbyCharacter) {
      return;
    }

    if (
      this.interactions.nearbyItem ||
      this.isMissionActionNearby() ||
      !this.controls.consumeInteract()
    ) {
      return;
    }

    this.controls.blockInteraction();
    this.showDialogue(this.nearbyCharacter);
  }

  update(deltaTime) {
    this.elapsedTime += deltaTime;
    this.nearbyCharacter = this.findNearbyCharacter();

    for (const character of this.world.characters) {
      if (!character.group.visible) {
        continue;
      }

      const phase = this.elapsedTime * 1.7 + character.idleOffset;
      character.interactionBadge.visible = true;
      character.interactionBadge.scale.setScalar(
        (this.nearbyCharacter === character ? 0.68 : 0.58) *
          (0.88 + Math.sin(phase * 2.2) * 0.12)
      );
      if (character.model) {
        character.model.position.y = Math.sin(phase) * 0.045;
      }
      if (character.head) {
        character.head.rotation.y = Math.sin(phase * 0.7) * 0.12;
      }
      if (character.arms.length === 2) {
        character.arms[0].rotation.z = Math.sin(phase) * 0.08;
        character.arms[1].rotation.z = -Math.sin(phase) * 0.08;
      }
    }

    if (this.nearbyCharacter) {
      const text = `E  ·  Talk to ${this.nearbyCharacter.name}`;
      if (!this.elements.interactionHint.textContent) {
        this.setPrompt(text);
      }
    } else if (
      this.promptText &&
      this.elements.interactionHint.textContent === this.promptText
    ) {
      this.setPrompt("");
    }

    if (this.dialogueTime > 0) {
      this.dialogueTime = Math.max(0, this.dialogueTime - deltaTime);
      if (this.dialogueTime === 0) {
        this.elements.dialogue.hidden = true;
      }
    }
  }

  findNearbyCharacter() {
    let nearestCharacter = null;
    let nearestDistanceSquared = TALK_DISTANCE * TALK_DISTANCE;

    for (const character of this.world.characters) {
      if (!character.group.visible) {
        continue;
      }

      character.group.getWorldPosition(this.worldPosition);
      const distanceSquared = this.robot.group.position.distanceToSquared(
        this.worldPosition
      );
      if (distanceSquared <= nearestDistanceSquared) {
        nearestCharacter = character;
        nearestDistanceSquared = distanceSquared;
      }
    }

    return nearestCharacter;
  }

  isMissionActionNearby() {
    if (!MISSION_ACTION_STEPS.has(this.progression.currentStep)) {
      return false;
    }

    const target = this.progression.getMarkerTarget();
    target.getWorldPosition(this.worldPosition);
    return this.robot.group.position.distanceToSquared(this.worldPosition) <= 4.5 ** 2;
  }

  showDialogue(character) {
    const mission = this.progression.getCurrentMission();
    this.elements.dialogueSpeaker.textContent = character.name;
    this.elements.dialogueText.textContent = this.getDialogue(character.id);
    this.elements.dialogueTask.textContent = mission
      ? `CURRENT MISSION · ${mission.title}`
      : "ALL TEN MISSIONS COMPLETE";
    this.elements.dialogue.hidden = false;
    this.dialogueTime = 8;
  }

  getDialogue(characterId) {
    const state = this.world.worldState;

    if (characterId === "maintenance") {
      if (state.powerRelayRepaired) {
        return "The fuse is back where it belongs. This whole facility has power again.";
      }
      if (state.fuseRecovered) {
        return "You found it. The relay is waiting for its fuse in the past.";
      }
      if (state.maintenanceClueFound) {
        return "That shift note explains everything. The fuse fell through the grate.";
      }
      return "The power relay failed long ago. A missing fuse may be the reason this factory went dark.";
    }

    if (characterId === "gardener") {
      if (state.seedPlanted) {
        return "The seed took root. Look at what patience and one small action can do.";
      }
      if (this.progression.currentStep < 5) {
        return "The garden disappeared when the factory lost power. Restore the relay first.";
      }
      return "There used to be a garden here. Recover the forgotten seed and plant it in the soil patch.";
    }

    if (characterId === "rail-worker") {
      if (state.railwayPinDelivered) {
        return "That pin is back in place. The railway can connect the far factory wing again.";
      }
      if (state.railwayPinRecovered) {
        return "You found the missing pin. Bring it to me and I can reconnect the track.";
      }
      return "The rail junction failed when its locking pin went missing. One small part could reconnect two distant factory wings.";
    }

    if (state.warningDelivered) {
      return "You brought the warning in time. The pressure machine survived the test.";
    }
    if (state.warningFound) {
      return "That note is right. Shut down line four before the pressure test begins.";
    }
    return "I am preparing the pressure test on line four. If something is wrong, warn me before I start.";
  }

  setPrompt(text) {
    if (
      this.promptText === text &&
      this.elements.interactionHint.textContent === text
    ) {
      return;
    }
    this.promptText = text;
    this.elements.interactionHint.textContent = text;
  }

  hideDialogue() {
    this.dialogueTime = 0;
    this.elements.dialogue.hidden = true;
  }
}
