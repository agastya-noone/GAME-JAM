import * as THREE from "three";
import { Robot } from "./js/robot.js";
import { FollowCamera } from "./js/camera.js";
import { createWorld } from "./js/world.js";
import { Controls } from "./js/controls.js";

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

  const { relayPosition } = createWorld(scene);
  const robot = new Robot();
  scene.add(robot.group);

  const followCamera = new FollowCamera(camera, robot.group);
  followCamera.update(1);

  const controls = new Controls(renderer.domElement, (isLocked) => {
    messageElement.classList.toggle("is-hidden", isLocked);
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
  let relayInspected = false;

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
    right.set(forward.z, 0, -forward.x);
    moveDirection
      .set(0, 0, 0)
      .addScaledVector(forward, input.z)
      .addScaledVector(right, input.x);

    if (moveDirection.lengthSq() > 0) {
      moveDirection.normalize();
      robot.group.rotation.y = Math.atan2(moveDirection.x, moveDirection.z);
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

    const isMoving = moveDirection.lengthSq() > 0.01;
    robot.update(deltaTime, isMoving);
    followCamera.update(deltaTime);

    const distanceToRelay = robot.group.position.distanceTo(relayPosition);
    const canInspect = distanceToRelay < 3.4;
    if (canInspect) {
      if (controls.consumeInteract()) {
        relayInspected = true;
      }
      hintElement.textContent = relayInspected
        ? "The relay is silent, but a little light remains."
        : "E  ·  Inspect the damaged relay";
    } else {
      controls.consumeInteract();
      hintElement.textContent = "";
    }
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
