import * as THREE from "three";

function makeBox(width, height, depth, color, materialOptions = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...materialOptions })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export class Robot {
  constructor() {
    this.group = new THREE.Group();
    this.walkTime = 0;
    this.idleTime = 0;
    this.walkAmount = 0;

    const shell = new THREE.MeshStandardMaterial({
      color: 0xaaa99c,
      roughness: 0.68,
      metalness: 0.22
    });
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x454e4b,
      roughness: 0.72,
      metalness: 0.35
    });
    const cyan = new THREE.MeshStandardMaterial({
      color: 0x8bf2e9,
      emissive: 0x25bdb4,
      emissiveIntensity: 2.2,
      roughness: 0.3
    });

    this.body = makeBox(0.78, 0.78, 0.58, 0x8d948b, {
      metalness: 0.3
    });
    this.body.position.y = 1.12;
    this.group.add(this.body);

    const chestPanel = makeBox(0.42, 0.28, 0.045, 0x596562);
    chestPanel.position.set(0, 1.12, 0.31);
    this.group.add(chestPanel);

    const chestLight = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), cyan);
    chestLight.position.set(0, 1.12, 0.345);
    this.group.add(chestLight);

    this.head = makeBox(0.68, 0.56, 0.58, 0xb8b5a7);
    this.head.position.set(0, 1.83, 0.03);
    this.group.add(this.head);

    const face = makeBox(0.52, 0.22, 0.045, 0x303a39);
    face.position.set(0, 1.83, 0.33);
    this.group.add(face);

    for (const eyeX of [-0.15, 0.15]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), cyan);
      eye.position.set(eyeX, 1.84, 0.37);
      this.group.add(eye);
    }

    const antennaStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.035, 0.2, 6),
      darkMetal
    );
    antennaStem.position.set(0.17, 2.2, 0.02);
    this.group.add(antennaStem);
    const antennaLight = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), cyan);
    antennaLight.position.set(0.17, 2.31, 0.02);
    this.group.add(antennaLight);

    this.arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.47, 1.39, 0);

      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), darkMetal);
      arm.add(shoulder);

      const upperArm = makeBox(0.23, 0.42, 0.24, 0x9b9c90);
      upperArm.position.y = -0.26;
      arm.add(upperArm);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), shell);
      elbow.position.y = -0.5;
      arm.add(elbow);

      const forearm = makeBox(0.25, 0.28, 0.28, 0x626e69);
      forearm.position.y = -0.68;
      arm.add(forearm);

      const hand = makeBox(0.24, 0.14, 0.25, 0x424c49);
      hand.position.y = -0.87;
      arm.add(hand);

      this.group.add(arm);
      this.arms.push(arm);
    }

    this.legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.23, 0.83, 0);

      const thigh = makeBox(0.27, 0.38, 0.3, 0x66716c);
      thigh.position.y = -0.2;
      leg.add(thigh);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), shell);
      knee.position.y = -0.41;
      leg.add(knee);

      const shin = makeBox(0.25, 0.28, 0.28, 0x505b57);
      shin.position.y = -0.59;
      leg.add(shin);

      const foot = makeBox(0.34, 0.16, 0.42, 0x424b48);
      foot.position.set(0, -0.75, 0.06);
      leg.add(foot);

      this.group.add(leg);
      this.legs.push(leg);
    }

    // The robot faces +Z, so its right side is the local -X side.
    this.rightArm = this.arms[0];
    this.leftArm = this.arms[1];
    this.rightLeg = this.legs[0];
    this.leftLeg = this.legs[1];
    this.parts = {
      body: this.body,
      head: this.head,
      leftArm: this.leftArm,
      rightArm: this.rightArm,
      leftLeg: this.leftLeg,
      rightLeg: this.rightLeg
    };
    this.attachments = new Map(
      Object.keys(this.parts).map((partName) => [partName, new Set()])
    );
  }

  attachToPart(partName, attachment) {
    const part = this.parts[partName];
    if (!part) {
      throw new Error(`Unknown robot part: ${partName}`);
    }
    if (!(attachment instanceof THREE.Object3D)) {
      throw new TypeError("Robot attachments must be Three.js objects.");
    }

    part.add(attachment);
    this.attachments.get(partName).add(attachment);
    return attachment;
  }

  removeAttachment(partName, attachment) {
    const part = this.parts[partName];
    const attachedObjects = this.attachments.get(partName);
    if (!part || !attachedObjects) {
      throw new Error(`Unknown robot part: ${partName}`);
    }

    if (attachment) {
      if (!attachedObjects.delete(attachment)) {
        return false;
      }
      part.remove(attachment);
      return true;
    }

    for (const attachedObject of attachedObjects) {
      part.remove(attachedObject);
    }
    attachedObjects.clear();
    return true;
  }

  update(deltaTime, isMoving, moveDirection) {
    if (isMoving) {
      this.walkTime += deltaTime * 8;
    }
    this.idleTime += deltaTime;

    const blend = 1 - Math.exp(-9 * deltaTime);
    const targetWalkAmount = isMoving ? 1 : 0;
    this.walkAmount += (targetWalkAmount - this.walkAmount) * blend;

    if (isMoving && moveDirection.lengthSq() > 0) {
      const targetRotation = Math.atan2(moveDirection.x, moveDirection.z);
      const difference = THREE.MathUtils.euclideanModulo(
        targetRotation - this.group.rotation.y + Math.PI,
        Math.PI * 2
      ) - Math.PI;
      this.group.rotation.y += difference * (1 - Math.exp(-10 * deltaTime));
    }

    const legSwing = Math.sin(this.walkTime) * 0.48 * this.walkAmount;
    const walkBob = Math.abs(Math.sin(this.walkTime * 2)) * 0.045 * this.walkAmount;
    const idleBlend = 1 - this.walkAmount;
    const idleBob = Math.sin(this.idleTime * 1.6) * 0.012 * idleBlend;
    const idleSway = Math.sin(this.idleTime * 1.1) * 0.018 * idleBlend;

    this.body.position.y = 1.12 + walkBob + idleBob;
    this.body.rotation.z = idleSway;
    this.head.rotation.y = Math.sin(this.idleTime * 0.8) * 0.025 * idleBlend;
    this.legs[0].rotation.x = legSwing;
    this.legs[1].rotation.x = -legSwing;
    this.arms[0].rotation.x = -legSwing * 0.72;
    this.arms[1].rotation.x = legSwing * 0.72;
  }
}
