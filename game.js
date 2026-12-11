import * as THREE from "three";
import { Robot } from "./js/robot.js";
import { FollowCamera } from "./js/camera.js";
import { createWorld } from "./js/world.js";
import { Controls } from "./js/controls.js";
import { Interactions } from "./js/interactions.js";
import { Inventory } from "./js/inventory.js";
import { Reconstruction } from "./js/reconstruction.js";
import { Abilities } from "./js/abilities.js";
import { TimelineSystem } from "./js/timeline.js";
import { LevelProgression } from "./js/progression.js";
import { AudioManager } from "./js/audio.js";
import { CharacterDialogue } from "./js/characters.js";
import { CollisionWorld } from "./js/collision.js";

const gameElement = document.querySelector("#game");
const startScreen = document.querySelector("#start-screen");
const startButton = document.querySelector("#start-button");
const hintElement = document.querySelector("#interaction-hint");
const errorElement = document.querySelector("#error-message");

function showStartupError(error) {
  console.error(error);
  errorElement.hidden = false;
  errorElement.textContent =
    "The game could not start. Check your internet connection and browser console.";
}

try {
  startGame();
} catch (error) {
  showStartupError(error);
}

function startGame() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    400
  );

  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance"
  });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  gameElement.prepend(renderer.domElement);

  const audio = new AudioManager({
    toggle: document.querySelector("#audio-toggle"),
    volume: document.querySelector("#master-volume")
  });
  audio.attachToCanvas(renderer.domElement);

  const world = createWorld(scene);
  const { salvageables, upgradeStation, magneticTargets } = world;
  const collisions = new CollisionWorld(world.colliders);
  const robot = new Robot();
  scene.add(robot.group);

  const followCamera = new FollowCamera(camera, robot.group);
  followCamera.update(1);

  const controls = new Controls(renderer.domElement, () => {});
  const inventory = new Inventory(document.querySelector("#inventory-items"));
  let progression;
  const interactions = new Interactions(
    scene,
    robot,
    controls,
    inventory,
    salvageables,
    {
      panel: document.querySelector("#salvage-panel"),
      name: document.querySelector("#salvage-name"),
      description: document.querySelector("#salvage-description"),
      condition: document.querySelector("#salvage-condition"),
      prompt: document.querySelector("#salvage-prompt"),
      progressSection: document.querySelector("#salvage-progress-section"),
      progressTrack: document.querySelector("#salvage-progress-track"),
      progressBar: document.querySelector("#salvage-progress-bar"),
      toast: document.querySelector("#salvage-toast")
    },
    audio
  );
  const reconstruction = new Reconstruction(
    robot,
    inventory,
    controls,
    upgradeStation,
    {
      panel: document.querySelector("#reconstruction-panel"),
      requirement: document.querySelector("#reconstruction-requirement"),
      prompt: document.querySelector("#reconstruction-prompt"),
      upgradeName: document.querySelector("#equipped-upgrade")
    },
    () => progression && progression.canEquipComponent(),
    audio
  );
  const abilities = new Abilities(
    scene,
    robot,
    controls,
    inventory,
    magneticTargets,
    reconstruction,
    {
      icon: document.querySelector("#magnetic-ability-icon"),
      status: document.querySelector("#magnetic-ability-status"),
      message: document.querySelector("#ability-message")
    },
    audio
  );
  const timeline = new TimelineSystem(
    scene,
    robot,
    controls,
    world,
    {
      indicator: document.querySelector("#timeline-indicator"),
      anchorIcon: document.querySelector("#chrono-anchor-icon"),
      prompt: hintElement,
      message: document.querySelector("#timeline-message"),
      flash: document.querySelector("#timeline-flash"),
      repairPanel: document.querySelector("#relay-repair-panel"),
      repairTitle: document.querySelector("#relay-panel-title"),
      repairDescription: document.querySelector("#relay-panel-description"),
      repairPrompt: document.querySelector("#relay-repair-prompt"),
      repairProgressSection: document.querySelector("#relay-repair-progress-section"),
      repairProgressTrack: document.querySelector("#relay-repair-progress-track"),
      repairProgressBar: document.querySelector("#relay-repair-progress-bar"),
      originPanel: document.querySelector("#origin-panel")
    },
    audio
  );
  audio.setTimeline(timeline.timeline);
  progression = new LevelProgression(
    scene,
    robot,
    world,
    timeline,
    inventory,
    reconstruction,
    abilities,
    {
      missionCounter: document.querySelector("#mission-counter"),
      missionTitle: document.querySelector("#mission-title"),
      missionDescription: document.querySelector("#mission-description"),
      step: document.querySelector("#objective-step"),
      objective: document.querySelector("#objective-text"),
      missionGuidance: document.querySelector("#mission-guidance"),
      missionToast: document.querySelector("#mission-toast"),
      completeScreen: document.querySelector("#level-complete"),
      completeTitle: document.querySelector("#level-complete-title"),
      completeDescription: document.querySelector("#ending-description"),
      originPanel: document.querySelector("#origin-panel"),
      originChoiceButtons: {
        restore: document.querySelector("#origin-choice-restore"),
        destroy: document.querySelector("#origin-choice-destroy"),
        guide: document.querySelector("#origin-choice-guide")
      }
    },
    audio
  );
  timeline.setProgression(progression);
  const characters = new CharacterDialogue(
    robot,
    controls,
    world,
    progression,
    interactions,
    {
      interactionHint: hintElement,
      dialogue: document.querySelector("#character-dialogue"),
      dialogueSpeaker: document.querySelector("#dialogue-speaker"),
      dialogueText: document.querySelector("#dialogue-text"),
      dialogueTask: document.querySelector("#dialogue-task"),
      dialogueClose: document.querySelector("#dialogue-close")
    }
  );
  let approximateObjectCount = 0;
  scene.traverse((object) => {
    if (object.isMesh || object.isPoints) {
      approximateObjectCount += 1;
    }
  });

  const velocity = new THREE.Vector3();
  const moveDirection = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const gravity = 20;
  const jumpSpeed = 7.2;
  let verticalSpeed = 0;
  let onGround = true;
  let previousTime = 0;
  let gameStarted = false;
  const performanceMonitor = document.querySelector("#performance-monitor");
  let performanceElapsed = 0;
  let performanceFrames = 0;

  window.addEventListener("keydown", (event) => {
    if (event.key === "F3" && !event.repeat && gameStarted) {
      event.preventDefault();
      performanceMonitor.hidden = !performanceMonitor.hidden;
      performanceElapsed = 0;
      performanceFrames = 0;
    }
  });

  startButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (gameStarted) {
      return;
    }

    gameStarted = true;
    gameElement.classList.add("is-started");
    startScreen.hidden = true;
    startButton.blur();
    controls.enable();
    audio.handleUserGesture();
  });

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(pixelRatio);
  }
  window.addEventListener("resize", resize);

  function update(deltaTime) {
    controls.beginFrame();
    if (!gameStarted) {
      controls.clearInput();
      moveDirection.set(0, 0, 0);
      audio.updateMovement(deltaTime, 0, false, false);
      robot.update(deltaTime, false, moveDirection);
      followCamera.update(deltaTime);
      return;
    }

    if (progression.isComplete) {
      controls.consumeLook();
      moveDirection.set(0, 0, 0);
      audio.updateMovement(deltaTime, 0, false, false);
      robot.update(deltaTime, false, moveDirection);
      followCamera.update(deltaTime);
      return;
    }

    characters.handleInput();
    const look = controls.consumeLook();
    followCamera.rotate(look.x, look.y);

    const input = controls.getMovement();
    forward.copy(followCamera.getForward());
    right.set(-forward.z, 0, forward.x);
    moveDirection
      .set(0, 0, 0)
      .addScaledVector(forward, input.z)
      .addScaledVector(right, input.x);

    if (moveDirection.lengthSq() > 0) {
      moveDirection.normalize();
    }

    const speed = 5.2;
    const acceleration = moveDirection.lengthSq() > 0 ? 13 : 9;
    const targetX = moveDirection.x * speed;
    const targetZ = moveDirection.z * speed;
    const blend = Math.min(1, acceleration * deltaTime);
    velocity.x += (targetX - velocity.x) * blend;
    velocity.z += (targetZ - velocity.z) * blend;

    if (controls.consumeJump() && onGround) {
      verticalSpeed = jumpSpeed;
      onGround = false;
      audio.play("jump");
    }

    verticalSpeed -= gravity * deltaTime;
    const nextX = robot.group.position.x + velocity.x * deltaTime;
    let nextZ = robot.group.position.z + velocity.z * deltaTime;
    const gap = world.seedEvent.gap;
    const insideRootGap =
      Math.abs(nextX - gap.centerX) <= gap.halfWidth ||
      Math.abs(robot.group.position.x - gap.centerX) <= gap.halfWidth;
    if (
      timeline.timeline === "FUTURE" &&
      !world.worldState.seedPlanted &&
      insideRootGap
    ) {
      const frontEdge = gap.centerZ - gap.depth / 2 - 0.45;
      const backEdge = gap.centerZ + gap.depth / 2 + 0.45;
      if (robot.group.position.z <= frontEdge && nextZ > frontEdge) {
        nextZ = frontEdge;
        velocity.z = 0;
      } else if (robot.group.position.z >= backEdge && nextZ < backEdge) {
        nextZ = backEdge;
        velocity.z = 0;
      }
    }

    const gate = world.exitGate;
    const insideGateSpan =
      Math.abs(nextX - gate.center.x) <= gate.halfWidth ||
      Math.abs(robot.group.position.x - gate.center.x) <= gate.halfWidth;

    if (!gate.open && insideGateSpan && robot.group.position.y < gate.height) {
      const frontEdge = gate.center.z - gate.depth / 2 - 0.45;
      const backEdge = gate.center.z + gate.depth / 2 + 0.45;
      if (robot.group.position.z <= frontEdge && nextZ > frontEdge) {
        nextZ = frontEdge;
        velocity.z = 0;
      } else if (robot.group.position.z >= backEdge && nextZ < backEdge) {
        nextZ = backEdge;
        velocity.z = 0;
      }
    }

    for (const expansionGate of world.expansion.gates) {
      if (expansionGate.open || robot.group.position.y >= expansionGate.height) {
        continue;
      }

      const insideExpansionGate =
        Math.abs(nextX - expansionGate.center.x) <= expansionGate.halfWidth ||
        Math.abs(robot.group.position.x - expansionGate.center.x) <= expansionGate.halfWidth;
      if (!insideExpansionGate) {
        continue;
      }

      const frontEdge =
        expansionGate.center.z - expansionGate.depth / 2 - 0.45;
      const backEdge =
        expansionGate.center.z + expansionGate.depth / 2 + 0.45;
      if (robot.group.position.z <= frontEdge && nextZ > frontEdge) {
        nextZ = frontEdge;
        velocity.z = 0;
      } else if (robot.group.position.z >= backEdge && nextZ < backEdge) {
        nextZ = backEdge;
        velocity.z = 0;
      }
    }

    const resolvedPosition = collisions.resolve(
      robot.group.position,
      nextX,
      nextZ,
      robot.group.position.y,
      2.45
    );
    robot.group.position.x = resolvedPosition.x;
    robot.group.position.z = resolvedPosition.z;
    if (resolvedPosition.blockedX) {
      velocity.x = 0;
    }
    if (resolvedPosition.blockedZ) {
      velocity.z = 0;
    }
    robot.group.position.y += verticalSpeed * deltaTime;

    // Keep the robot inside the large ground plane and land it on the floor.
    robot.group.position.z = THREE.MathUtils.clamp(
      robot.group.position.z,
      -120,
      world.expansion.bounds.maxZ
    );
    if (
      robot.group.position.z >= world.expansion.bounds.minZ &&
      robot.group.position.z <= world.expansion.bounds.maxZ
    ) {
      robot.group.position.x = THREE.MathUtils.clamp(
        robot.group.position.x,
        world.expansion.bounds.minX,
        world.expansion.bounds.maxX
      );
    } else {
      robot.group.position.x = THREE.MathUtils.clamp(
        robot.group.position.x,
        -120,
        120
      );
    }
    if (robot.group.position.y <= 0) {
      const landed = !onGround;
      robot.group.position.y = 0;
      verticalSpeed = 0;
      onGround = true;
      if (landed) {
        audio.play("land");
      }
    }

    const horizontalSpeed = Math.hypot(velocity.x, velocity.z);
    const isMoving = horizontalSpeed > 0.12;
    audio.updateMovement(deltaTime, horizontalSpeed, isMoving, onGround);
    robot.update(deltaTime, isMoving, moveDirection);
    followCamera.update(deltaTime);

    timeline.update(deltaTime);
    interactions.update(deltaTime);
    reconstruction.update();
    abilities.update(deltaTime);
    progression.update(deltaTime);
    characters.update(deltaTime);
  }

  function updatePerformanceMonitor(deltaTime) {
    if (performanceMonitor.hidden || !gameStarted) {
      return;
    }

    performanceElapsed += deltaTime;
    performanceFrames += 1;
    if (performanceElapsed < 0.5) {
      return;
    }

    const fps = Math.round(performanceFrames / performanceElapsed);
    performanceMonitor.textContent =
      `FPS ${fps} · OBJECTS ~${approximateObjectCount} · DRAWS ${renderer.info.render.calls}`;
    performanceElapsed = 0;
    performanceFrames = 0;
  }

  function animate(time) {
    requestAnimationFrame(animate);
    const deltaTime = previousTime === 0
      ? 0
      : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;

    update(deltaTime);
    renderer.render(scene, camera);
    updatePerformanceMonitor(deltaTime);
  }

  requestAnimationFrame(animate);
}
