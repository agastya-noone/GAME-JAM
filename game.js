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

const gameElement = document.querySelector("#game");
const messageElement = document.querySelector("#game-message");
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
    300
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  gameElement.prepend(renderer.domElement);

  const world = createWorld(scene);
  const { salvageables, upgradeStation, magneticTargets } = world;
  const robot = new Robot();
  scene.add(robot.group);

  const followCamera = new FollowCamera(camera, robot.group);
  followCamera.update(1);

  const controls = new Controls(renderer.domElement, (isLocked) => {
    messageElement.classList.toggle("is-hidden", isLocked);
  });
  const inventory = new Inventory(document.querySelector("#inventory-items"));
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
    }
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
    }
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
    }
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
      repairPrompt: document.querySelector("#relay-repair-prompt"),
      repairProgressSection: document.querySelector("#relay-repair-progress-section"),
      repairProgressTrack: document.querySelector("#relay-repair-progress-track"),
      repairProgressBar: document.querySelector("#relay-repair-progress-bar")
    }
  );

  const velocity = new THREE.Vector3();
  const moveDirection = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const gravity = 20;
  const jumpSpeed = 7.2;
  let verticalSpeed = 0;
  let onGround = true;
  let previousTime = 0;

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }
  window.addEventListener("resize", resize);

  function update(deltaTime) {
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
    }

    verticalSpeed -= gravity * deltaTime;
    robot.group.position.x += velocity.x * deltaTime;
    robot.group.position.z += velocity.z * deltaTime;
    robot.group.position.y += verticalSpeed * deltaTime;

    // Keep the robot inside the large ground plane and land it on the floor.
    robot.group.position.x = THREE.MathUtils.clamp(robot.group.position.x, -120, 120);
    robot.group.position.z = THREE.MathUtils.clamp(robot.group.position.z, -120, 120);
    if (robot.group.position.y <= 0) {
      robot.group.position.y = 0;
      verticalSpeed = 0;
      onGround = true;
    }

    const isMoving = Math.hypot(velocity.x, velocity.z) > 0.12;
    robot.update(deltaTime, isMoving, moveDirection);
    followCamera.update(deltaTime);

    timeline.update(deltaTime);
    interactions.update(deltaTime);
    reconstruction.update();
    abilities.update(deltaTime);
  }

  function animate(time) {
    requestAnimationFrame(animate);
    const deltaTime = previousTime === 0
      ? 0
      : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;

    update(deltaTime);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}
