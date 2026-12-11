import * as THREE from "three";

const MAGNETIC_CORE_ID = "magnetic-core";

function makeBox(width, height, depth, material) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    material
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createMagneticArmAttachment() {
  const attachment = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x303a3b,
    roughness: 0.55,
    metalness: 0.68
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0x697772,
    roughness: 0.48,
    metalness: 0.72
  });
  const cyan = new THREE.MeshStandardMaterial({
    color: 0x9bfff2,
    emissive: 0x28e2d4,
    emissiveIntensity: 2.8,
    roughness: 0.25
  });

  // The cuff sits over the robot's existing forearm, so its original arm remains visible.
  attachment.position.set(0, -0.56, 0.12);
  const cuff = makeBox(0.42, 0.48, 0.4, darkMetal);
  cuff.position.set(0, 0, 0);
  attachment.add(cuff);

  for (const side of [-1, 1]) {
    const armorPlate = makeBox(0.09, 0.34, 0.43, trim);
    armorPlate.position.set(side * 0.24, -0.02, 0);
    attachment.add(armorPlate);

    const prong = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.12, 0.42, 6),
      darkMetal
    );
    prong.position.set(side * 0.2, -0.42, 0.17);
    prong.rotation.x = -0.28;
    prong.castShadow = true;
    attachment.add(prong);
  }

  const coil = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, 0.075, 5, 10),
    trim
  );
  coil.position.set(0, -0.16, 0.32);
  attachment.add(coil);

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), cyan);
  core.position.set(0, -0.16, 0.34);
  attachment.add(core);

  const statusLight = makeBox(0.12, 0.08, 0.06, cyan);
  statusLight.position.set(0, 0.1, 0.22);
  attachment.add(statusLight);

  return attachment;
}

export class Reconstruction {
  constructor(robot, inventory, controls, station, elements) {
    this.robot = robot;
    this.inventory = inventory;
    this.controls = controls;
    this.station = station;
    this.elements = elements;
    this.isEquipped = false;
    this.wasInteractHeld = false;
    this.robotPosition = new THREE.Vector3();
    this.stationPosition = new THREE.Vector3();
    this.elements.upgradeName.textContent = "NO UPGRADE EQUIPPED";
  }

  update() {
    const interactHeld = this.controls.isKeyDown("e");
    const pressedThisFrame = interactHeld && !this.wasInteractHeld;
    this.wasInteractHeld = interactHeld;

    this.robot.group.getWorldPosition(this.robotPosition);
    this.station.getWorldPosition(this.stationPosition);
    const isNearby = this.robotPosition.distanceTo(this.stationPosition) <= 3.2;

    this.elements.panel.hidden = !isNearby;
    this.elements.panel.setAttribute("aria-hidden", String(!isNearby));
    if (!isNearby) {
      return;
    }

    this.elements.requirement.textContent = this.isEquipped
      ? "MAGNETIC ARM INSTALLED"
      : this.inventory.has(MAGNETIC_CORE_ID)
        ? "MAGNETIC CORE FRAGMENT  ·  AVAILABLE"
        : "REQUIRES  ·  MAGNETIC CORE FRAGMENT";
    this.elements.prompt.textContent = this.isEquipped
      ? "This upgrade is already equipped"
      : this.inventory.has(MAGNETIC_CORE_ID)
        ? "Press E to reconstruct the Magnetic Arm"
        : "Recover a Magnetic Core Fragment first";

    if (pressedThisFrame && !this.isEquipped) {
      this.equipMagneticArm();
    }
  }

  equipMagneticArm() {
    if (this.isEquipped || !this.inventory.has(MAGNETIC_CORE_ID)) {
      return false;
    }
    if (!this.inventory.remove(MAGNETIC_CORE_ID)) {
      return false;
    }

    this.robot.attachToPart("rightArm", createMagneticArmAttachment());
    this.isEquipped = true;
    this.elements.upgradeName.textContent = "MAGNETIC ARM";
    this.elements.requirement.textContent = "MAGNETIC ARM INSTALLED";
    this.elements.prompt.textContent = "Reconstruction complete";
    return true;
  }
}
