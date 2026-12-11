import * as THREE from "three";

const BOX = new THREE.BoxGeometry(1, 1, 1);
const BEAM = new THREE.CylinderGeometry(0.5, 0.5, 1, 7);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 8, 6);

function addBox(
  parent, width, height, depth, x, y, z, material,
  rotationY = 0, rotationX = 0, rotationZ = 0, castsShadow = true
) {
  const mesh = new THREE.Mesh(BOX, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.rotation.set(rotationX, rotationY, rotationZ);
  mesh.castShadow = castsShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, radius, height, x, y, z, material, sides = 8) {
  const mesh = new THREE.Mesh(
    sides === 8 ? new THREE.CylinderGeometry(0.5, 0.5, 1, 8) : BEAM,
    material
  );
  mesh.position.set(x, y, z);
  mesh.scale.set(radius * 2, height, radius * 2);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function addBeam(parent, start, end, radius, material) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(BEAM, material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.scale.set(radius * 2, direction.length(), radius * 2);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize()
  );
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function addSphere(parent, radius, x, y, z, material) {
  const mesh = new THREE.Mesh(UNIT_SPHERE, material);
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(radius);
  parent.add(mesh);
  return mesh;
}

function makeRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function createMaterials() {
  return {
    ground: new THREE.MeshStandardMaterial({
      color: 0x35433e,
      roughness: 0.98,
      metalness: 0.04
    }),
    path: new THREE.MeshStandardMaterial({
      color: 0x696657,
      roughness: 0.95
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0x59645f,
      roughness: 0.9
    }),
    paleConcrete: new THREE.MeshStandardMaterial({
      color: 0x747970,
      roughness: 0.86
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0x283633,
      roughness: 0.72,
      metalness: 0.46
    }),
    metal: new THREE.MeshStandardMaterial({
      color: 0x52615d,
      roughness: 0.58,
      metalness: 0.58
    }),
    rust: new THREE.MeshStandardMaterial({
      color: 0x795b43,
      roughness: 0.86,
      metalness: 0.24
    }),
    energy: new THREE.MeshStandardMaterial({
      color: 0x8ff7e9,
      emissive: 0x25bcb1,
      emissiveIntensity: 2.3,
      roughness: 0.3
    })
  };
}

function buildFactoryShell(scene, materials, x, z, width, depth, height, variant) {
  const { concrete, paleConcrete, darkMetal, rust } = materials;
  addBox(scene, width + 1.2, 0.55, depth + 1.2, x, 0.28, z, darkMetal);

  const cornerX = width / 2 - 0.55;
  const cornerZ = depth / 2 - 0.55;
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      const columnHeight = height * (sideX === 1 && variant % 2 ? 0.68 : 1);
      addBox(
        scene, 1.1, columnHeight, 1.1,
        x + sideX * cornerX, columnHeight / 2 + 0.5, z + sideZ * cornerZ,
        sideX === sideZ ? paleConcrete : concrete
      );
    }
  }

  addBox(scene, width + 0.8, 0.8, 1.1, x, height + 0.2, z, concrete);
  addBox(
    scene, 1, height * 0.58, depth * 0.7,
    x - width * 0.46, height * 0.34 + 0.35, z + depth * 0.12,
    variant % 2 ? paleConcrete : concrete
  );
  addBox(
    scene, width * 0.74, height * 0.44, 0.65,
    x + width * 0.1, height * 0.4 + 0.35, z + depth * 0.46,
    darkMetal
  );

  const roofX = x + (variant % 2 ? width * 0.2 : -width * 0.18);
  addBox(
    scene, width * 0.62, 0.65, depth * 0.48,
    roofX, height + 0.65, z - depth * 0.12, rust,
    variant % 2 ? -0.08 : 0.12, 0, variant % 2 ? 0.04 : -0.06
  );
  addBeam(
    scene,
    new THREE.Vector3(x - width * 0.2, 1.1, z - depth * 0.35),
    new THREE.Vector3(x + width * 0.46, height * 0.74, z - depth * 0.35),
    0.3,
    darkMetal
  );

  for (let pipeIndex = 0; pipeIndex < 2; pipeIndex += 1) {
    const pipeX = x + width * 0.38 + pipeIndex * 0.55;
    addBeam(
      scene,
      new THREE.Vector3(pipeX, 0.8, z - depth * 0.55),
      new THREE.Vector3(pipeX, height * 0.62, z - depth * 0.55),
      0.16,
      rust
    );
    addBeam(
      scene,
      new THREE.Vector3(pipeX, height * 0.62, z - depth * 0.55),
      new THREE.Vector3(pipeX + 2.2, height * 0.62, z - depth * 0.55),
      0.16,
      rust
    );
  }
}

function buildGenerator(scene, materials, x, z, withGlow) {
  const { darkMetal, metal, rust, energy } = materials;
  const generator = new THREE.Group();
  generator.position.set(x, 0, z);
  scene.add(generator);

  addBox(generator, 3.5, 0.5, 3.1, 0, 0.25, 0, darkMetal);
  addBox(generator, 2.8, 0.28, 2.5, 0, 0.64, 0, rust);
  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.38, 2.4, 8),
    metal
  );
  housing.position.y = 1.98;
  housing.castShadow = true;
  generator.add(housing);
  addCylinder(generator, 1.12, 0.3, 0, 3.32, 0, darkMetal);
  addCylinder(generator, 0.72, 0.18, 0, 3.55, 0, rust);

  for (const side of [-1, 1]) {
    addBox(generator, 0.28, 1.9, 0.62, side * 1.15, 2, 0, darkMetal);
    addBeam(
      generator,
      new THREE.Vector3(side * 1.45, 0.45, 0.9),
      new THREE.Vector3(side * 1.45, 0.45, 2.7),
      0.13,
      rust
    );
  }

  addSphere(generator, 0.38, 0, 2.05, -1.12, energy);
  addBox(generator, 0.55, 0.16, 0.12, 0, 2.05, -1.46, darkMetal);
  if (withGlow) {
    const glow = new THREE.PointLight(0x43d9cf, 2.8, 9);
    glow.position.set(0, 2, -1.4);
    generator.add(glow);
  }
}

function buildTower(scene, materials, x, z, height, lean) {
  const { darkMetal, metal, rust } = materials;
  const foot = 1.8;
  const top = 0.8;
  const leanX = lean * height * 0.12;
  const corners = [
    [-1, -1], [1, -1], [-1, 1], [1, 1]
  ];

  for (const [sideX, sideZ] of corners) {
    const lower = new THREE.Vector3(x + sideX * foot, 0.2, z + sideZ * foot);
    const upper = new THREE.Vector3(
      x + leanX + sideX * top, height, z + sideZ * top
    );
    addBeam(scene, lower, upper, 0.18, darkMetal);
    addBeam(
      scene,
      new THREE.Vector3(x + sideX * foot, height * 0.52, z + sideZ * foot),
      new THREE.Vector3(x + leanX + sideX * top, height * 0.52, z + sideZ * top),
      0.11,
      rust
    );
  }

  for (const level of [0.28, 0.53, 0.78]) {
    const y = height * level;
    const width = THREE.MathUtils.lerp(foot, top, level);
    addBeam(
      scene,
      new THREE.Vector3(x + leanX * level - width, y, z),
      new THREE.Vector3(x + leanX * level + width, y, z),
      0.13,
      metal
    );
    addBeam(
      scene,
      new THREE.Vector3(x + leanX * level, y, z - width),
      new THREE.Vector3(x + leanX * level, y, z + width),
      0.13,
      metal
    );
  }

  addBeam(
    scene,
    new THREE.Vector3(x + leanX - 0.8, height, z),
    new THREE.Vector3(x + leanX + 0.8, height, z),
    0.2,
    rust
  );
  addSphere(scene, 0.32, x + leanX, height + 0.2, z, materials.energy);
}

function addRubbleInstances(scene, materials, random) {
  const patches = [
    [-42, -27, 12], [39, -12, 11], [-51, 15, 13], [47, 33, 12],
    [-46, 49, 12], [52, 68, 12], [-38, 83, 10], [39, 97, 9]
  ];
  const rocks = [];
  const metalScrap = [];
  const pipes = [];

  for (const [centerX, centerZ, count] of patches) {
    for (let index = 0; index < count; index += 1) {
      const x = centerX + (random() - 0.5) * 16;
      const z = centerZ + (random() - 0.5) * 15;
      const size = 0.45 + random() * 1.15;

      if (random() > 0.52) {
        rocks.push({
          x, y: size * 0.45, z, size,
          rotation: [random() * 0.3, random() * Math.PI, random() * 0.22],
          shade: random()
        });
      } else {
        metalScrap.push({
          x, y: size * 0.3, z, size,
          rotation: [random() * 0.16, random() * Math.PI, random() * 0.12],
          shade: random()
        });
        if (index % 3 === 0) {
          pipes.push({
            x: x + size * 0.5,
            y: 0.24,
            z: z + (random() - 0.5) * 1.2,
            length: 1.4 + random() * 2.8,
            rotation: random() * Math.PI
          });
        }
      }
    }
  }

  function instanceColor(shade, low, high) {
    return new THREE.Color(low).lerp(new THREE.Color(high), shade * 0.55);
  }

  function createInstances(geometry, material, entries, makeTransform, colorRange) {
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    const dummy = new THREE.Object3D();
    entries.forEach((entry, index) => {
      makeTransform(entry, dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      if (colorRange) {
        mesh.setColorAt(
          index,
          instanceColor(entry.shade, colorRange[0], colorRange[1])
        );
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }

  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const rockMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96
  });
  const scrapGeometry = new THREE.BoxGeometry(1.7, 0.55, 1);
  const scrapMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.28
  });
  const pipeGeometry = new THREE.CylinderGeometry(0.12, 0.12, 1, 7);

  createInstances(
    rockGeometry,
    rockMaterial,
    rocks,
    (rock, object) => {
      object.position.set(rock.x, rock.y, rock.z);
      object.rotation.set(...rock.rotation);
      object.scale.setScalar(rock.size);
    },
    [0x424c48, 0x89887a]
  );
  createInstances(
    scrapGeometry,
    scrapMaterial,
    metalScrap,
    (scrap, object) => {
      object.position.set(scrap.x, scrap.y, scrap.z);
      object.rotation.set(...scrap.rotation);
      object.scale.set(scrap.size, scrap.size, scrap.size);
    },
    [0x493c34, 0x9a6d4b]
  );
  createInstances(
    pipeGeometry,
    materials.darkMetal,
    pipes,
    (pipe, object) => {
      object.position.set(pipe.x, pipe.y, pipe.z);
      object.rotation.set(0, pipe.rotation, Math.PI / 2);
      object.scale.set(1, pipe.length, 1);
    }
  );
}

function buildDestination(scene, materials) {
  const { darkMetal, metal, rust, energy } = materials;
  const structure = new THREE.Group();
  structure.position.z = 111;
  scene.add(structure);

  addBox(structure, 34, 1.6, 22, 0, 0.8, 0, darkMetal);
  addBox(structure, 24, 1.2, 15, 0, 2.1, 0, rust);
  addBox(structure, 5.2, 25, 5.2, 0, 13.5, 0, darkMetal);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(14, 1.1, 5, 30, Math.PI * 1.72),
    rust
  );
  outerRing.position.set(0, 26, 0);
  outerRing.rotation.z = 0.28;
  outerRing.castShadow = true;
  structure.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(10.2, 0.42, 5, 26, Math.PI * 1.35),
    metal
  );
  innerRing.position.set(0, 25.8, 0.25);
  innerRing.rotation.z = -0.5;
  structure.add(innerRing);

  for (const side of [-1, 1]) {
    addBeam(
      structure,
      new THREE.Vector3(side * 12, 2, 0),
      new THREE.Vector3(side * 8, 18, 0),
      0.75,
      darkMetal
    );
    addBeam(
      structure,
      new THREE.Vector3(side * 8, 18, 0),
      new THREE.Vector3(0, 13, 0),
      0.46,
      metal
    );
  }

  const energyColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.55, 16, 7),
    energy
  );
  energyColumn.position.set(0, 12, -0.4);
  structure.add(energyColumn);
  addSphere(structure, 0.9, 0, 27, -0.4, energy);

  const destinationGlow = new THREE.PointLight(0x57e6d9, 8, 34);
  destinationGlow.position.set(0, 24, -2);
  structure.add(destinationGlow);
}

function createSalvageables(scene, materials) {
  const { darkMetal, metal, rust, concrete } = materials;
  const machines = [];

  function makeMachine(id, name, description, condition, componentName, x, z) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    scene.add(group);
    const highlightMaterial = new THREE.MeshStandardMaterial({
      color: 0x8ff7e9,
      emissive: 0x25bcb1,
      emissiveIntensity: 0.65,
      roughness: 0.28
    });
    const machine = {
      id,
      name,
      description,
      condition,
      componentName,
      group,
      highlightMaterial,
      baseGlow: 0.65,
      flashTime: 0,
      collected: false
    };
    machines.push(machine);
    return { group, highlightMaterial };
  }

  // The split magnetic ring and exposed cyan center make this core easy to spot.
  const core = makeMachine(
    "magnetic-core",
    "Broken Magnetic Core",
    "A fractured field coil still hums with a faint charge.",
    "CRITICAL",
    "Magnetic Core Fragment",
    -8.5,
    24
  );
  addBox(core.group, 2.8, 0.3, 2.2, 0, 0.15, 0, darkMetal);
  addBox(core.group, 2.1, 0.22, 1.7, 0, 0.41, 0, rust);
  const splitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.16, 5, 12, Math.PI * 1.62),
    metal
  );
  splitRing.position.set(0, 1.18, 0);
  splitRing.rotation.z = 0.16;
  splitRing.castShadow = true;
  core.group.add(splitRing);
  addBeam(
    core.group,
    new THREE.Vector3(-0.95, 0.55, 0),
    new THREE.Vector3(-0.45, 1.55, 0),
    0.12,
    concrete
  );
  addBeam(
    core.group,
    new THREE.Vector3(0.8, 0.5, 0),
    new THREE.Vector3(0.34, 1.45, 0),
    0.12,
    rust
  );
  addSphere(core.group, 0.34, 0, 1.18, 0.08, core.highlightMaterial);

  // A snapped drill arm and exposed bit give this machine a different silhouette.
  const drill = makeMachine(
    "drill-mechanism",
    "Damaged Drill Mechanism",
    "The drive assembly is jammed, but its carbide head is intact.",
    "HEAVILY DAMAGED",
    "Drill Drive Assembly",
    13,
    52
  );
  addBox(drill.group, 3.2, 0.35, 2.2, 0, 0.18, 0, darkMetal);
  addBox(drill.group, 1.55, 0.78, 1.15, -0.5, 0.72, 0, rust);
  const drillMotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.62, 1.45, 7),
    metal
  );
  drillMotor.position.set(0.2, 1.18, 0);
  drillMotor.rotation.z = -Math.PI / 2;
  drillMotor.castShadow = true;
  drill.group.add(drillMotor);
  const drillBit = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.9, 6), concrete);
  drillBit.position.set(1.38, 1.18, 0);
  drillBit.rotation.z = -Math.PI / 2;
  drillBit.castShadow = true;
  drill.group.add(drillBit);
  addBeam(
    drill.group,
    new THREE.Vector3(-0.8, 0.95, 0.45),
    new THREE.Vector3(-1.4, 1.8, 0.45),
    0.14,
    metal
  );
  addSphere(drill.group, 0.25, -0.5, 1.2, -0.62, drill.highlightMaterial);

  // The final salvage machine is a squat generator with a cracked cyan chamber.
  const generator = makeMachine(
    "broken-generator",
    "Broken Energy Generator",
    "Its casing is split open around a recoverable power cell.",
    "UNSTABLE",
    "Damaged Power Cell",
    15,
    97
  );
  addBox(generator.group, 3.1, 0.42, 2.7, 0, 0.21, 0, darkMetal);
  addBox(generator.group, 2.4, 1.45, 1.9, 0, 1.12, 0, rust, 0, 0, 0.06);
  addBox(generator.group, 0.38, 1.9, 2, -1.18, 1.5, 0, metal);
  addBox(generator.group, 0.38, 1.35, 2, 1.18, 1.22, 0, metal, 0, 0, -0.12);
  addCylinder(generator.group, 0.52, 0.2, 0, 1.95, 0, darkMetal);
  addSphere(generator.group, 0.42, 0, 1.2, -1, generator.highlightMaterial);
  addBeam(
    generator.group,
    new THREE.Vector3(0.8, 1.7, 0.7),
    new THREE.Vector3(1.9, 2.4, 0.7),
    0.12,
    rust
  );
  addBox(generator.group, 0.8, 0.18, 0.35, -1.3, 2.32, 0, darkMetal);

  return machines;
}

function createUpgradeStation(scene, materials) {
  const { darkMetal, metal, rust } = materials;
  const station = new THREE.Group();
  station.position.set(-6.8, 0, 1.5);
  scene.add(station);

  addBox(station, 3.8, 0.45, 2.8, 0, 0.23, 0, darkMetal);
  addBox(station, 3.2, 0.24, 2.35, 0, 0.58, 0, rust);
  addBox(station, 2.6, 0.28, 1.8, 0, 0.83, 0, metal);
  addBeam(
    station,
    new THREE.Vector3(-1.25, 0.7, -0.75),
    new THREE.Vector3(-0.9, 2.6, -0.75),
    0.16,
    darkMetal
  );
  addBeam(
    station,
    new THREE.Vector3(1.25, 0.7, -0.75),
    new THREE.Vector3(0.9, 2.6, -0.75),
    0.16,
    darkMetal
  );
  addBeam(
    station,
    new THREE.Vector3(-0.9, 2.6, -0.75),
    new THREE.Vector3(0.9, 2.6, -0.75),
    0.16,
    rust
  );

  const socketMaterial = new THREE.MeshStandardMaterial({
    color: 0x8ff7e9,
    emissive: 0x25bcb1,
    emissiveIntensity: 1.8,
    roughness: 0.28
  });
  addSphere(station, 0.42, 0, 1.2, 0, socketMaterial);
  const stationLight = new THREE.PointLight(0x43d9cf, 2.1, 8);
  stationLight.position.set(0, 1.6, 0);
  station.add(stationLight);
  return station;
}

function createMagneticTargets(scene, materials) {
  const targets = [];
  const targetPositions = [
    [-3.5, 28],
    [19, 55],
    [9, 82],
    [-18, 98]
  ];

  targetPositions.forEach(([x, z], index) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    scene.add(group);

    const highlightMaterial = new THREE.MeshStandardMaterial({
      color: 0x8ff7e9,
      emissive: 0x25bcb1,
      emissiveIntensity: 0.12,
      roughness: 0.3
    });
    addBox(group, 1.5, 0.2, 1.1, 0, 0.18, 0, materials.darkMetal);

    if (index % 2 === 0) {
      addBox(group, 1.15, 0.32, 0.84, 0, 0.43, 0, materials.rust, 0.28);
      addBox(group, 0.95, 0.1, 0.16, 0, 0.46, 0.5, highlightMaterial, 0.28);
      addBeam(
        group,
        new THREE.Vector3(-0.55, 0.3, -0.34),
        new THREE.Vector3(0.45, 0.75, -0.34),
        0.1,
        materials.metal
      );
    } else {
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.5, 0.72, 7),
        materials.metal
      );
      drum.position.set(0, 0.55, 0);
      drum.rotation.z = Math.PI / 2;
      drum.castShadow = true;
      group.add(drum);
      addCylinder(group, 0.32, 0.1, 0, 0.55, -0.42, highlightMaterial, 7);
      addBox(group, 0.75, 0.12, 0.16, 0, 0.95, 0, materials.rust, 0, 0, 0.2);
    }

    targets.push({
      id: `ferrous-scrap-${index + 1}`,
      componentName: "Ferrous Scrap",
      group,
      highlightMaterial,
      collected: false
    });
  });

  return targets;
}

function createChronoAnchor(scene, materials) {
  const anchor = new THREE.Group();
  anchor.position.set(4, 0, -2);
  scene.add(anchor);

  addBox(anchor, 2.8, 0.35, 2.4, 0, 0.18, 0, materials.darkMetal);
  addBox(anchor, 2.3, 0.2, 1.9, 0, 0.44, 0, materials.metal);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.12, 6, 12),
    materials.rust
  );
  ring.position.set(0, 1.35, 0);
  ring.castShadow = true;
  anchor.add(ring);

  const glowMaterial = new THREE.MeshStandardMaterial({
    color: 0x9bfff2,
    emissive: 0x36e9dd,
    emissiveIntensity: 1.1,
    roughness: 0.25
  });
  addSphere(anchor, 0.28, 0, 1.35, 0, glowMaterial);
  const light = new THREE.PointLight(0x55e6dc, 1.2, 9);
  light.position.set(0, 1.6, 0);
  anchor.add(light);

  return { group: anchor, glowMaterial, light };
}

function createPowerGrid(scene, materials) {
  const cableMaterial = new THREE.MeshStandardMaterial({
    color: 0x263936,
    emissive: 0x20d8d0,
    emissiveIntensity: 0.02,
    roughness: 0.52,
    metalness: 0.62
  });

  const cableRuns = [
    [[0, 2.1, 10], [-17, 3.6, 19], [-24, 5.2, 30]],
    [[0, 2.1, 10], [17, 3.8, 24], [24, 4.5, 37]],
    [[-24, 5.2, 30], [-25, 4.1, 48], [-31, 4.8, 62]],
    [[24, 4.5, 37], [25, 3.5, 57], [30, 4.2, 72]]
  ];
  for (const run of cableRuns) {
    for (let index = 0; index < run.length - 1; index += 1) {
      const start = new THREE.Vector3(...run[index]);
      const end = new THREE.Vector3(...run[index + 1]);
      addBeam(scene, start, end, 0.13, cableMaterial);
    }
  }

  const indicators = [];
  const indicatorPositions = [
    [-24, 6, 30], [24, 5.4, 37], [-31, 5.5, 62], [30, 4.9, 72]
  ];
  for (const [x, y, z] of indicatorPositions) {
    const lampMaterial = new THREE.MeshStandardMaterial({
      color: 0x6f7a72,
      emissive: 0x38e8db,
      emissiveIntensity: 0.03,
      roughness: 0.3
    });
    addSphere(scene, 0.22, x, y, z, lampMaterial);
    const light = new THREE.PointLight(0x42e2d7, 0, 11);
    light.position.set(x, y, z);
    scene.add(light);
    indicators.push({ material: lampMaterial, light });
  }

  return { cableMaterial, indicators };
}

function createFutureMachine(scene, materials) {
  const machine = new THREE.Group();
  machine.position.set(7, 0, 86);
  scene.add(machine);

  addBox(machine, 4.4, 0.55, 3.5, 0, 0.28, 0, materials.darkMetal);
  addBox(machine, 3.2, 1.65, 2.5, 0, 1.35, 0, materials.rust);
  addBox(machine, 0.28, 2.2, 2.8, -1.65, 1.35, 0, materials.metal);
  addBox(machine, 0.28, 2.2, 2.8, 1.65, 1.35, 0, materials.metal);
  const statusMaterial = new THREE.MeshStandardMaterial({
    color: 0x8ff7e9,
    emissive: 0x25bcb1,
    emissiveIntensity: 0.02,
    roughness: 0.3
  });
  addSphere(machine, 0.28, 0, 1.55, -1.28, statusMaterial);

  const rotor = new THREE.Group();
  rotor.position.set(0, 1.25, 1.34);
  const rotorHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.45, 8),
    materials.darkMetal
  );
  rotorHub.rotation.x = Math.PI / 2;
  rotor.add(rotorHub);
  for (let index = 0; index < 4; index += 1) {
    addBox(
      rotor, 0.16, 1.25, 0.12,
      0, 0, 0,
      materials.metal,
      0, 0, index * Math.PI / 2
    );
  }
  machine.add(rotor);

  const light = new THREE.PointLight(0x42e2d7, 0, 13);
  light.position.set(0, 2, -1.6);
  machine.add(light);
  return { group: machine, rotor, statusMaterial, light };
}

function createFutureSalvage(scene) {
  const group = new THREE.Group();
  group.position.set(10.2, 0, 86);
  group.visible = false;
  scene.add(group);

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0x626e69,
    roughness: 0.58,
    metalness: 0.5
  });
  const highlightMaterial = new THREE.MeshStandardMaterial({
    color: 0x8ff7e9,
    emissive: 0x25bcb1,
    emissiveIntensity: 0.65,
    roughness: 0.3
  });
  addBox(group, 1.4, 0.28, 1.2, 0, 0.14, 0, bodyMaterial);
  addBox(group, 0.9, 0.55, 0.75, 0, 0.55, 0, bodyMaterial);
  addSphere(group, 0.24, 0, 0.62, -0.42, highlightMaterial);

  return {
    id: "relay-servo",
    name: "Powered Relay Actuator",
    description: "A newly released servo assembly from the restored machine.",
    condition: "OPERATIONAL",
    componentName: "Relay Servo",
    group,
    highlightMaterial,
    baseGlow: 0.65,
    flashTime: 0,
    available: false,
    collected: false
  };
}

export function createWorld(scene) {
  const materials = createMaterials();
  const random = makeRandom(43821);
  const { ground, path, darkMetal, metal, rust, energy } = materials;

  scene.name = "THE FORGOTTEN FACILITY";
  scene.userData.locationName = "THE FORGOTTEN FACILITY";
  scene.background = new THREE.Color(0x899994);
  scene.fog = new THREE.Fog(0x899994, 38, 180);

  const hemisphere = new THREE.HemisphereLight(0xc5d5d0, 0x283632, 1.8);
  scene.add(hemisphere);

  const sun = new THREE.DirectionalLight(0xffd0a1, 2.7);
  sun.position.set(-34, 52, -22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -58;
  sun.shadow.camera.right = 58;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -48;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const coolRim = new THREE.DirectionalLight(0x83c9c0, 0.7);
  coolRim.position.set(30, 24, 72);
  scene.add(coolRim);

  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 280),
    ground
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // The broad, gently bending causeway keeps the destination easy to read.
  const route = [
    { x: 0, z: -16 },
    { x: 0, z: 8 },
    { x: 1.5, z: 29 },
    { x: 4.5, z: 52 },
    { x: 7, z: 76 },
    { x: 5, z: 101 }
  ];
  for (let index = 0; index < route.length - 1; index += 1) {
    const start = route[index];
    const end = route[index + 1];
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const length = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const middleX = (start.x + end.x) / 2;
    const middleZ = (start.z + end.z) / 2;

    addBox(scene, 13, 0.08, length + 0.3, middleX, 0.015, middleZ, path, angle, 0, 0, false);
    const markerCount = Math.floor(length / 6);
    for (let marker = 0; marker < markerCount; marker += 1) {
      const along = (marker + 0.5) / markerCount;
      const markerX = THREE.MathUtils.lerp(start.x, end.x, along);
      const markerZ = THREE.MathUtils.lerp(start.z, end.z, along);
      for (const side of [-1, 1]) {
        addBox(
          scene, 0.22, 0.12, 1.1,
          markerX + Math.cos(angle) * side * 6.7, 0.07, markerZ - Math.sin(angle) * side * 6.7,
          rust, angle, 0, 0, false
        );
      }
    }
  }

  // Ruined factory shells form distant walls around the walkable route.
  buildFactoryShell(scene, materials, -26, 15, 17, 16, 11, 0);
  buildFactoryShell(scene, materials, 28, 30, 19, 18, 13, 1);
  buildFactoryShell(scene, materials, -34, 55, 20, 17, 14, 2);
  buildFactoryShell(scene, materials, 32, 68, 18, 17, 12, 3);
  buildFactoryShell(scene, materials, -49, 88, 15, 18, 10, 4);
  buildFactoryShell(scene, materials, 48, 96, 17, 18, 12, 5);

  // Broken conduit runs link the ruins and hint at the facility's old power grid.
  for (const side of [-1, 1]) {
    const x = side * 15;
    addBeam(
      scene,
      new THREE.Vector3(x, 1.7, 14),
      new THREE.Vector3(x + side * 4, 1.7, 32),
      0.28,
      darkMetal
    );
    addBeam(
      scene,
      new THREE.Vector3(x + side * 4, 1.7, 32),
      new THREE.Vector3(x + side * 4, 0.25, 37),
      0.28,
      rust
    );
    addBeam(
      scene,
      new THREE.Vector3(side * 18, 2.1, 52),
      new THREE.Vector3(side * 25, 2.1, 61),
      0.22,
      metal
    );
  }

  // Damaged generators make small cyan landmarks beside the main path.
  buildGenerator(scene, materials, -10.5, 29, true);
  buildGenerator(scene, materials, 17, 47, false);
  buildGenerator(scene, materials, -13, 69, true);
  buildGenerator(scene, materials, 17, 83, false);

  // Tall, broken transmission towers create a layered industrial skyline.
  buildTower(scene, materials, -40, 25, 17, -1);
  buildTower(scene, materials, 41, 54, 15, 1);
  buildTower(scene, materials, -46, 76, 19, 1);
  buildTower(scene, materials, 42, 91, 16, -1);

  addRubbleInstances(scene, materials, random);
  buildDestination(scene, materials);

  // Keep the original relay location; the missing part is visible beside its socket.
  const relay = new THREE.Group();
  relay.position.set(0, 0, 10);
  addBox(relay, 1.5, 0.42, 1.25, 0, 0.21, 0, darkMetal);
  addBox(relay, 0.95, 0.9, 0.75, 0, 0.86, 0, rust);
  addBox(relay, 1.18, 0.16, 0.88, 0, 1.39, 0, metal);
  addBox(relay, 0.44, 0.12, 0.16, 0, 1.55, 0.42, darkMetal);
  const missingRelayPart = new THREE.Group();
  missingRelayPart.position.set(1.05, 0.12, 0.45);
  addBox(missingRelayPart, 0.32, 0.16, 0.24, 0, 0, 0, rust, 0.3);
  addSphere(missingRelayPart, 0.11, 0.08, 0.14, 0.1, darkMetal);
  relay.add(missingRelayPart);

  const installedRelayPart = new THREE.Group();
  addBox(installedRelayPart, 0.48, 0.18, 0.26, 0, 1.57, 0.42, metal);
  addSphere(installedRelayPart, 0.19, 0, 1.7, 0.46, energy);
  installedRelayPart.visible = false;
  relay.add(installedRelayPart);

  const relayGlow = new THREE.PointLight(0x54dcd2, 0, 8);
  relayGlow.position.set(0, 1.75, 0.65);
  relay.add(relayGlow);
  scene.add(relay);

  // Small path beacons reinforce the route without cluttering its center.
  for (const z of [38, 63, 88]) {
    const routeX = z < 50 ? 2 : z < 78 ? 5.5 : 6;
    for (const side of [-1, 1]) {
      const beacon = new THREE.Group();
      beacon.position.set(routeX + side * 8.3, 0, z);
      addBox(beacon, 0.75, 1.8, 0.75, 0, 0.9, 0, darkMetal);
      addBox(beacon, 0.9, 0.18, 0.9, 0, 1.8, 0, rust);
      addSphere(beacon, 0.22, 0, 2.05, 0, energy);
      scene.add(beacon);
    }
  }

  const salvageables = createSalvageables(scene, materials);
  const upgradeStation = createUpgradeStation(scene, materials);
  const magneticTargets = createMagneticTargets(scene, materials);
  const chronoAnchor = createChronoAnchor(scene, materials);
  const powerGrid = createPowerGrid(scene, materials);
  const futureMachine = createFutureMachine(scene, materials);
  const futureSalvage = createFutureSalvage(scene);
  salvageables.push(futureSalvage);

  const worldState = {
    currentTimeline: "PAST",
    powerRelayRepaired: false
  };

  return {
    relay,
    relayPosition: relay.position,
    salvageables,
    upgradeStation,
    magneticTargets,
    chronoAnchor,
    powerGrid,
    futureMachine,
    futureSalvage,
    relayVisuals: {
      missingPart: missingRelayPart,
      installedPart: installedRelayPart,
      glow: relayGlow,
      socketPosition: new THREE.Vector3(0, 1.57, 0.42)
    },
    worldState,
    lighting: { sun, hemisphere }
  };
}
