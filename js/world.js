import * as THREE from "three";

const BOX = new THREE.BoxGeometry(1, 1, 1);
const BEAM = new THREE.CylinderGeometry(0.5, 0.5, 1, 7);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 8, 6);
const CYLINDER_GEOMETRIES = new Map([
  [8, new THREE.CylinderGeometry(0.5, 0.5, 1, 8)]
]);

function getCylinderGeometry(sides) {
  if (!CYLINDER_GEOMETRIES.has(sides)) {
    CYLINDER_GEOMETRIES.set(
      sides,
      new THREE.CylinderGeometry(0.5, 0.5, 1, sides)
    );
  }
  return CYLINDER_GEOMETRIES.get(sides);
}

function addBox(
  parent, width, height, depth, x, y, z, material,
  rotationY = 0, rotationX = 0, rotationZ = 0, castsShadow = false
) {
  const mesh = new THREE.Mesh(BOX, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.rotation.set(rotationX, rotationY, rotationZ);
  mesh.castShadow = castsShadow;
  mesh.receiveShadow = castsShadow;
  parent.add(mesh);
  return mesh;
}

function addBoxInstances(parent, material, entries) {
  const mesh = new THREE.InstancedMesh(BOX, material, entries.length);
  const transform = new THREE.Object3D();
  entries.forEach((entry, index) => {
    transform.position.set(...entry.position);
    transform.rotation.set(...entry.rotation);
    transform.scale.set(...entry.scale);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, radius, height, x, y, z, material, sides = 8) {
  const mesh = new THREE.Mesh(getCylinderGeometry(sides), material);
  mesh.position.set(x, y, z);
  mesh.scale.set(radius * 2, height, radius * 2);
  mesh.castShadow = false;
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
  mesh.castShadow = false;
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
    }),
    soil: new THREE.MeshStandardMaterial({
      color: 0x493c30,
      roughness: 0.98
    }),
    bark: new THREE.MeshStandardMaterial({
      color: 0x514537,
      roughness: 0.94
    }),
    leaves: new THREE.MeshStandardMaterial({
      color: 0x526d49,
      roughness: 0.9
    }),
    water: new THREE.MeshStandardMaterial({
      color: 0x467c72,
      emissive: 0x16453e,
      emissiveIntensity: 0.3,
      roughness: 0.28,
      metalness: 0.12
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
        sideX === sideZ ? paleConcrete : concrete,
        0, 0, 0, true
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
    variant % 2 ? -0.08 : 0.12, 0, variant % 2 ? 0.04 : -0.06, true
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
    [-46, 49, 12], [52, 68, 12], [-38, 83, 10], [39, 97, 9],
    [-18, 18, 8], [19, 40, 8], [-18, 52, 8],
    [19, 70, 8], [-18, 84, 8], [19, 101, 8]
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
  station.position.set(-4, 0, 86);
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
    const ownedGeometries = [];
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
      const drumGeometry = new THREE.CylinderGeometry(0.42, 0.5, 0.72, 7);
      ownedGeometries.push(drumGeometry);
      const drum = new THREE.Mesh(
        drumGeometry,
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
      ownedGeometries,
      collected: false
    });
  });

  return targets;
}

function createExitGate(scene, materials) {
  const gateGroup = new THREE.Group();
  gateGroup.position.set(5, 0, 106);
  scene.add(gateGroup);

  const gateWidth = 18;
  const gateHeight = 5.8;
  addBox(gateGroup, gateWidth, 0.5, 0.8, 0, 0.25, 0, materials.darkMetal);
  addBox(gateGroup, 0.7, gateHeight, 0.8, -8.65, gateHeight / 2, 0, materials.darkMetal);
  addBox(gateGroup, 0.7, gateHeight, 0.8, 8.65, gateHeight / 2, 0, materials.darkMetal);
  addBox(gateGroup, gateWidth, 0.7, 0.8, 0, gateHeight - 0.35, 0, materials.rust);
  const gateBars = [];
  for (let index = -7; index <= 7; index += 1) {
    gateBars.push({
      position: [index * 1.1, gateHeight / 2, 0],
      rotation: [0, 0, 0],
      scale: [0.2, gateHeight - 1, 0.32]
    });
  }
  addBoxInstances(gateGroup, materials.metal, gateBars);

  const gate = {
    group: gateGroup,
    center: gateGroup.position.clone(),
    halfWidth: 9,
    depth: 0.8,
    height: gateHeight,
    open: false
  };

  const latchGroup = new THREE.Group();
  latchGroup.position.set(5, 2.5, 105.45);
  scene.add(latchGroup);
  const highlightMaterial = new THREE.MeshStandardMaterial({
    color: 0x8ff7e9,
    emissive: 0x25bcb1,
    emissiveIntensity: 0.08,
    roughness: 0.28,
    metalness: 0.5
  });
  addBox(latchGroup, 0.9, 0.7, 0.35, 0, 0, 0, materials.darkMetal);
  addBox(latchGroup, 0.28, 0.52, 0.42, 0, 0, -0.2, highlightMaterial);
  addSphere(latchGroup, 0.16, 0, 0, -0.48, highlightMaterial);

  const latch = {
    id: "exit-gate-latch",
    componentName: "Gate Latch",
    group: latchGroup,
    highlightMaterial,
    collected: false,
    available: false,
    isExitGateLatch: true,
    onCollected: () => {
      gate.open = true;
      gateGroup.visible = false;
    }
  };

  return { gate, latch };
}

function createChronoAnchor(scene, materials) {
  const anchor = new THREE.Group();
  anchor.position.set(4, 0, -2);
  scene.add(anchor);

  addBox(anchor, 2.8, 0.35, 2.4, 0, 0.18, 0, materials.darkMetal);
  addBox(anchor, 2.3, 0.2, 1.9, 0, 0.44, 0, materials.metal);
  const fieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.04, 0.045, 5, 16),
    materials.energy
  );
  fieldRing.rotation.x = Math.PI / 2;
  fieldRing.position.y = 0.58;
  anchor.add(fieldRing);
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
    indicators.push({ material: lampMaterial });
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

function createRelayClue(scene, materials) {
  const group = new THREE.Group();
  group.position.set(3.2, 0, 7.3);
  scene.add(group);

  const grateSize = { width: 2.2, depth: 1.7 };
  addBox(group, grateSize.width, 0.12, grateSize.depth, 0, 0.06, 0, materials.darkMetal);
  addBox(group, 1.65, 0.035, 1.2, 0, 0.015, 0, materials.rust);

  for (let index = -2; index <= 2; index += 1) {
    addBox(group, 0.075, 0.09, 1.45, index * 0.34, 0.17, 0, materials.metal);
  }
  for (const side of [-1, 1]) {
    addBox(
      group, grateSize.width, 0.1, 0.12,
      0, 0.17, side * (grateSize.depth / 2 - 0.08), materials.rust
    );
  }

  const sign = new THREE.Group();
  sign.position.set(1.28, 0, 0);
  addBox(sign, 0.12, 1.15, 0.12, 0, 0.57, 0, materials.darkMetal);
  addBox(sign, 1.35, 0.82, 0.12, 0, 1.14, 0, materials.rust);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const context = canvas.getContext("2d");
  context.fillStyle = "#182626";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#8ce8dc";
  context.lineWidth = 8;
  context.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
  context.fillStyle = "#e9c28f";
  context.font = "bold 42px Arial";
  context.fillText("SHIFT NOTE", 32, 75);
  context.fillStyle = "#d6e7dc";
  context.font = "bold 38px Arial";
  context.fillText("FUSE SLIPPED", 32, 155);
  context.fillText("THROUGH GRATE", 32, 210);
  context.fillStyle = "#8ce8dc";
  context.font = "26px Arial";
  context.fillText("RELAY SERVICE · BAY 01", 32, 270);

  const noteTexture = new THREE.CanvasTexture(canvas);
  noteTexture.colorSpace = THREE.SRGBColorSpace;
  const noteFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.22, 0.72),
    new THREE.MeshBasicMaterial({
      map: noteTexture,
      side: THREE.DoubleSide
    })
  );
  noteFace.position.set(0, 1.14, -0.067);
  noteFace.rotation.y = Math.PI;
  sign.add(noteFace);
  group.add(sign);

  return { group, noteTexture };
}

function createWorkerRemnants(scene, materials) {
  const remnants = new THREE.Group();
  remnants.position.set(-4.3, 0, 8.1);
  scene.add(remnants);

  addBox(remnants, 1.25, 0.62, 0.82, 0, 0.34, 0, materials.darkMetal, 0.08);
  addBox(remnants, 1.32, 0.12, 0.88, 0, 0.72, 0, materials.rust, 0.08);
  addBox(remnants, 0.1, 0.34, 0.08, 0, 0.89, 0.36, materials.metal);
  addBeam(
    remnants,
    new THREE.Vector3(-0.4, 0.81, 0.37),
    new THREE.Vector3(0.4, 0.81, 0.37),
    0.045,
    materials.metal
  );

  const hardHat = new THREE.Group();
  hardHat.position.set(0.92, 0.08, 0.24);
  addCylinder(hardHat, 0.2, 0.07, 0, 0.05, 0, materials.rust, 7);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2),
    materials.paleConcrete
  );
  dome.position.y = 0.08;
  hardHat.add(dome);
  remnants.add(hardHat);

  addCylinder(remnants, 0.1, 0.2, -0.78, 0.12, 0.52, materials.metal, 7);
  return remnants;
}

function createRelayFuse(scene, materials, position) {
  const group = new THREE.Group();
  group.position.copy(position);

  const ceramic = new THREE.MeshStandardMaterial({
    color: 0xb9c6b8,
    roughness: 0.45,
    metalness: 0.18
  });
  addBox(group, 0.48, 0.2, 0.22, 0, 0, 0, ceramic);
  addBox(group, 0.09, 0.25, 0.26, -0.25, 0, 0, materials.metal);
  addBox(group, 0.09, 0.25, 0.26, 0.25, 0, 0, materials.metal);
  addBox(group, 0.15, 0.13, 0.23, 0, 0, 0, materials.energy);
  group.visible = false;
  scene.add(group);
  return group;
}

function createSeedEvent(scene, materials) {
  const waterPipe = new THREE.Group();
  waterPipe.position.set(-12.5, 0, 66.3);
  scene.add(waterPipe);
  addBeam(
    waterPipe,
    new THREE.Vector3(-2, 0.72, 0),
    new THREE.Vector3(-0.2, 0.72, 0),
    0.25,
    materials.darkMetal
  );
  addBeam(
    waterPipe,
    new THREE.Vector3(0.35, 0.72, 0),
    new THREE.Vector3(2.2, 0.72, 0),
    0.25,
    materials.rust
  );
  addBeam(
    waterPipe,
    new THREE.Vector3(0.15, 0.72, 0),
    new THREE.Vector3(0.15, 0.18, 0.45),
    0.18,
    materials.metal
  );

  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 8),
    materials.water
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0.45, 0.025, 0.7);
  waterPipe.add(puddle);

  const soilPatch = new THREE.Group();
  soilPatch.position.set(-8, 0, 66.8);
  scene.add(soilPatch);
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(1.25, 8),
    materials.soil
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.035;
  soilPatch.add(soil);
  addBox(soilPatch, 0.12, 0.16, 1.8, -1.02, 0.08, 0, materials.rust);
  addBox(soilPatch, 0.12, 0.16, 1.8, 1.02, 0.08, 0, materials.rust);

  const seedGroup = new THREE.Group();
  seedGroup.position.set(-10.5, 0.28, 66.2);
  const seedMaterial = new THREE.MeshStandardMaterial({
    color: 0x8c7041,
    emissive: 0x273b18,
    emissiveIntensity: 0.45,
    roughness: 0.65
  });
  const seed = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), seedMaterial);
  seed.scale.set(1, 0.72, 0.82);
  seedGroup.add(seed);
  addBeam(
    seedGroup,
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0.04, 0.33, 0),
    0.025,
    materials.leaves
  );
  const firstLeaf = new THREE.Mesh(
    new THREE.ConeGeometry(0.095, 0.28, 4),
    materials.leaves
  );
  firstLeaf.position.set(-0.1, 0.28, 0);
  firstLeaf.rotation.z = Math.PI / 3;
  seedGroup.add(firstLeaf);
  const secondLeaf = firstLeaf.clone();
  secondLeaf.position.x = 0.12;
  secondLeaf.rotation.z = -Math.PI / 3;
  seedGroup.add(secondLeaf);
  scene.add(seedGroup);

  const sprout = new THREE.Group();
  sprout.position.y = 0.05;
  soilPatch.add(sprout);
  addBeam(
    sprout,
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.52, 0),
    0.045,
    materials.leaves
  );
  const sproutLeaf = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.24, 0),
    materials.leaves
  );
  sproutLeaf.position.set(0.16, 0.5, 0);
  sproutLeaf.scale.set(1.4, 0.55, 0.75);
  sprout.add(sproutLeaf);
  sprout.visible = false;

  const gap = {
    centerX: 7,
    centerZ: 74,
    halfWidth: 30,
    depth: 6,
    height: 4
  };
  const gapVisual = new THREE.Group();
  gapVisual.position.set(gap.centerX, 0, gap.centerZ);
  const gapMaterial = new THREE.MeshStandardMaterial({
    color: 0x121917,
    roughness: 1
  });
  addBox(
    gapVisual,
    gap.halfWidth * 2,
    0.12,
    gap.depth,
    0,
    0.035,
    0,
    gapMaterial,
    0,
    0,
    0,
    false
  );
  scene.add(gapVisual);

  const pastCatwalk = new THREE.Group();
  pastCatwalk.position.copy(gapVisual.position);
  addBox(
    pastCatwalk,
    gap.halfWidth * 2,
    0.24,
    gap.depth,
    0,
    0.12,
    0,
    materials.darkMetal
  );
  const catwalkTreads = [];
  for (let x = -28; x <= 28; x += 4) {
    catwalkTreads.push({
      position: [x, 0.3, 0],
      rotation: [0, 0, 0],
      scale: [0.16, 0.1, gap.depth - 0.3]
    });
  }
  addBoxInstances(pastCatwalk, materials.rust, catwalkTreads);
  for (const side of [-1, 1]) {
    addBeam(
      pastCatwalk,
      new THREE.Vector3(-gap.halfWidth, 0.42, side * 2.45),
      new THREE.Vector3(gap.halfWidth, 0.42, side * 2.45),
      0.08,
      materials.metal
    );
  }
  scene.add(pastCatwalk);

  const rootBridge = new THREE.Group();
  rootBridge.position.copy(gapVisual.position);
  addBox(rootBridge, 16, 0.2, gap.depth, 0, 0.12, 0, materials.bark);
  for (let x = -7; x <= 7; x += 3.5) {
    addBeam(
      rootBridge,
      new THREE.Vector3(x, 0.25, -2.8),
      new THREE.Vector3(x + 0.4, 0.25, 2.8),
      0.34,
      materials.bark
    );
  }
  for (const z of [-2.4, 2.4]) {
    addBeam(
      rootBridge,
      new THREE.Vector3(-7.5, 0.24, z),
      new THREE.Vector3(7.5, 0.24, z),
      0.28,
      materials.bark
    );
  }
  scene.add(rootBridge);

  const tree = new THREE.Group();
  tree.position.set(-10.5, 0, 67.5);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 1.2, 13, 7),
    materials.bark
  );
  trunk.position.y = 6.5;
  tree.add(trunk);
  addBeam(
    tree,
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(17, 0.3, 6.5),
    0.62,
    materials.bark
  );
  addBeam(
    tree,
    new THREE.Vector3(0, 1.1, 0.35),
    new THREE.Vector3(17, 0.3, 7),
    0.38,
    materials.bark
  );
  addBeam(
    tree,
    new THREE.Vector3(-0.1, 8, 0),
    new THREE.Vector3(3.2, 11, 0.8),
    0.3,
    materials.bark
  );
  addBeam(
    tree,
    new THREE.Vector3(0.1, 7, 0),
    new THREE.Vector3(-3.1, 10.4, -0.5),
    0.28,
    materials.bark
  );
  for (const [x, y, z, size] of [
    [-3, 10, -0.5, 2.4],
    [0, 12, 0.2, 2.7],
    [3, 10.5, 1, 2.5],
    [1, 9.5, -1.4, 2]
  ]) {
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1, 0),
      materials.leaves
    );
    crown.position.set(x, y, z);
    crown.scale.set(size, size * 0.78, size * 0.9);
    tree.add(crown);
  }
  scene.add(tree);

  return {
    waterPipe,
    soilPatch,
    seedGroup,
    seedGlowMaterial: seedMaterial,
    sprout,
    gapVisual,
    pastCatwalk,
    rootBridge,
    tree,
    gap,
    destinationPosition: new THREE.Vector3(7, 0, 81)
  };
}

function createNameBadge(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const context = canvas.getContext("2d");
  context.fillStyle = "rgba(12, 25, 27, 0.88)";
  context.fillRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.strokeStyle = "#72dcd3";
  context.lineWidth = 6;
  context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.fillStyle = "#e8f4ec";
  context.font = "bold 42px Segoe UI, Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false
  }));
  sprite.scale.set(3.2, 0.7, 1);
  return sprite;
}

function createInteractionBadge() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.fillStyle = "#68e5d8";
  context.beginPath();
  context.arc(64, 64, 53, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#102221";
  context.font = "bold 66px Segoe UI, Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("E", 64, 65);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false
  }));
  sprite.scale.set(0.58, 0.58, 1);
  return sprite;
}

function createFactoryDroid(scene, id, name, position, shellColor, accentColor) {
  const group = new THREE.Group();
  group.position.copy(position);
  const shell = new THREE.MeshStandardMaterial({
    color: shellColor,
    roughness: 0.54,
    metalness: 0.62
  });
  const accent = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.4,
    roughness: 0.3
  });
  const model = new THREE.Group();
  group.add(model);

  addBox(model, 0.82, 0.82, 0.58, 0, 1.35, 0, shell);
  addBox(model, 0.62, 0.12, 0.64, 0, 1.54, 0.02, materialsForTaskDroid.trim);

  const head = new THREE.Group();
  head.position.set(0, 2.12, 0.04);
  addBox(head, 0.72, 0.58, 0.62, 0, 0, 0, shell);
  addBox(head, 0.42, 0.12, 0.08, 0, -0.02, 0.34, accent);
  group.add(head);

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.52, 1.62, 0);
    addBox(arm, 0.22, 0.68, 0.27, 0, -0.31, 0, shell);
    addBox(arm, 0.28, 0.16, 0.3, 0, -0.64, 0, materialsForTaskDroid.trim);
    group.add(arm);
    arms.push(arm);

    addBox(model, 0.26, 0.68, 0.3, side * 0.24, 0.42, 0, shell);
    addBox(model, 0.3, 0.12, 0.32, side * 0.24, 0.12, 0.02, materialsForTaskDroid.trim);
  }

  const badge = createInteractionBadge();
  badge.position.set(0, 3.05, 0);
  group.add(badge);
  const nameBadge = createNameBadge(name);
  nameBadge.position.set(0, 3.56, 0);
  group.add(nameBadge);
  scene.add(group);

  return {
    id,
    name,
    group,
    model,
    head,
    arms,
    interactionBadge: badge,
    idleOffset: id === "maintenance" ? 0 : 1.7
  };
}

const materialsForTaskDroid = {
  trim: new THREE.MeshStandardMaterial({
    color: 0x526765,
    roughness: 0.48,
    metalness: 0.68
  })
};

function createFactoryCharacters(scene, materials, warningEvent) {
  const maintenance = createFactoryDroid(
    scene,
    "maintenance",
    "MICA / MAINTENANCE",
    new THREE.Vector3(-4.2, 0, 12),
    0x687a76,
    0x38d5ca
  );
  const gardener = createFactoryDroid(
    scene,
    "gardener",
    "FERN / GARDENING",
    new THREE.Vector3(-3.2, 0, 63.5),
    0x77836a,
    0x8cdf9c
  );
  const engineerBadge = createInteractionBadge();
  engineerBadge.position.set(0, 3.05, -0.12);
  warningEvent.engineer.add(engineerBadge);
  const engineerName = createNameBadge("UNIT-7 / ENGINEER");
  engineerName.position.set(0, 3.56, -0.12);
  warningEvent.engineer.add(engineerName);

  return [
    maintenance,
    gardener,
    {
      id: "engineer",
      name: "UNIT-7 / FACTORY ENGINEER",
      group: warningEvent.engineer,
      model: warningEvent.engineerFigure,
      head: null,
      arms: [],
      interactionBadge: engineerBadge,
      idleOffset: 2.8
    }
  ];
}

function createWarningEvent(scene, materials) {
  const noteGroup = new THREE.Group();
  noteGroup.position.set(-16, 0.82, 54);
  addBox(noteGroup, 0.88, 0.06, 0.72, 0, 0, 0, materials.darkMetal);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const context = canvas.getContext("2d");
  context.fillStyle = "#e0d1ad";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#9c593c";
  context.lineWidth = 12;
  context.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
  context.fillStyle = "#7a3d2c";
  context.font = "bold 52px Arial";
  context.fillText("PRESSURE WARNING", 28, 84);
  context.fillStyle = "#263b38";
  context.font = "bold 38px Arial";
  context.fillText("SHUT DOWN LINE 4", 28, 154);
  context.fillText("BEFORE THE TEST", 28, 208);
  context.font = "28px Arial";
  context.fillText("MAINTENANCE · BAY 04", 28, 266);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const noteMaterial = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide
  });
  const noteFace = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.48), noteMaterial);
  noteFace.position.set(0, 0.07, 0.015);
  noteGroup.add(noteFace);
  const noteGlowMaterial = new THREE.MeshStandardMaterial({
    color: 0x9bfff2,
    emissive: 0x36e9dd,
    emissiveIntensity: 0.25,
    roughness: 0.3
  });
  addBox(noteGroup, 0.08, 0.035, 0.04, 0, 0.1, 0.38, noteGlowMaterial);
  scene.add(noteGroup);

  const engineer = new THREE.Group();
  engineer.position.set(-16, 0, 94);
  addBox(engineer, 2.2, 0.16, 1.2, 0, 0.85, 0.75, materials.darkMetal);
  addBox(engineer, 0.16, 0.82, 0.16, -0.82, 0.42, 0.75, materials.metal);
  addBox(engineer, 0.16, 0.82, 0.16, 0.82, 0.42, 0.75, materials.metal);
  const engineerFigure = new THREE.Group();
  addBox(engineerFigure, 0.58, 0.9, 0.42, 0, 1.55, -0.18, materials.rust);
  addBox(engineerFigure, 0.46, 0.38, 0.42, 0, 2.18, -0.12, materials.paleConcrete);
  addBox(engineerFigure, 0.64, 0.12, 0.56, 0, 2.38, -0.12, materials.metal);
  for (const side of [-1, 1]) {
    addBox(engineerFigure, 0.18, 0.76, 0.2, side * 0.27, 0.45, -0.18, materials.darkMetal);
    addBox(engineerFigure, 0.16, 0.8, 0.2, side * 0.43, 1.58, 0, materials.metal);
  }
  addSphere(engineerFigure, 0.11, 0, 1.58, 0.06, materials.energy);
  engineer.add(engineerFigure);
  scene.add(engineer);

  const machine = new THREE.Group();
  machine.position.set(-16, 0, 94);
  addBox(machine, 4.8, 0.42, 3.8, 0, 0.22, 0, materials.darkMetal);

  const destroyedParts = new THREE.Group();
  addBox(destroyedParts, 3.4, 1.8, 2.6, 0, 1.32, 0, materials.rust, 0, 0, 0.08);
  addBox(destroyedParts, 1.2, 0.35, 0.7, -1.2, 2.2, 0.4, materials.darkMetal, 0.2);
  addBeam(
    destroyedParts,
    new THREE.Vector3(0.7, 0.6, 1.1),
    new THREE.Vector3(1.8, 1.2, 1.7),
    0.16,
    materials.rust
  );
  addSphere(destroyedParts, 0.28, 0, 1.35, 1.32, materials.darkMetal);
  machine.add(destroyedParts);

  const savedParts = new THREE.Group();
  addBox(savedParts, 3.2, 1.8, 2.5, 0, 1.3, 0, materials.paleConcrete);
  addBox(savedParts, 0.34, 1.95, 2.75, -1.78, 1.3, 0, materials.metal);
  addBox(savedParts, 0.34, 1.95, 2.75, 1.78, 1.3, 0, materials.metal);
  const statusMaterial = new THREE.MeshStandardMaterial({
    color: 0x9bfff2,
    emissive: 0x36e9dd,
    emissiveIntensity: 2,
    roughness: 0.28
  });
  addSphere(savedParts, 0.32, 0, 1.42, 1.32, statusMaterial);
  const rotor = new THREE.Group();
  rotor.position.set(0, 1.2, 1.38);
  addCylinder(rotor, 0.34, 0.34, 0, 0, 0, materials.darkMetal);
  for (let index = 0; index < 3; index += 1) {
    addBox(
      rotor,
      0.16,
      1.1,
      0.12,
      0,
      0,
      0,
      materials.metal,
      0,
      0,
      index * Math.PI / 3
    );
  }
  savedParts.add(rotor);
  machine.add(savedParts);
  scene.add(machine);

  const componentGroup = new THREE.Group();
  componentGroup.position.set(-14.35, 0, 95.35);
  addBox(componentGroup, 0.72, 0.58, 0.72, 0, 0.36, 0, materials.darkMetal);
  const componentHighlight = new THREE.MeshStandardMaterial({
    color: 0x8ff7e9,
    emissive: 0x25bcb1,
    emissiveIntensity: 0.65,
    roughness: 0.3
  });
  addCylinder(componentGroup, 0.25, 0.22, 0, 0.7, 0, componentHighlight);
  componentGroup.visible = false;
  scene.add(componentGroup);
  const component = {
    id: "pressure-regulator",
    name: "Preserved Pressure Regulator",
    description: "An intact regulator from the machine saved by the warning.",
    condition: "OPERATIONAL",
    componentName: "Pressure Regulator",
    group: componentGroup,
    highlightMaterial: componentHighlight,
    baseGlow: 0.65,
    flashTime: 0,
    available: false,
    collected: false
  };

  return {
    noteGroup,
    noteGlowMaterial,
    engineer,
    engineerFigure,
    machine,
    destroyedParts,
    savedParts,
    rotor,
    component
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
  sun.shadow.mapSize.set(1024, 1024);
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
  const routeMarkers = [];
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
        routeMarkers.push({
          x: markerX + Math.cos(angle) * side * 6.7,
          z: markerZ - Math.sin(angle) * side * 6.7,
          angle
        });
      }
    }
  }

  const routeMarkerInstances = new THREE.InstancedMesh(
    BOX,
    rust,
    routeMarkers.length
  );
  const routeMarkerTransform = new THREE.Object3D();
  routeMarkers.forEach((marker, index) => {
    routeMarkerTransform.position.set(marker.x, 0.07, marker.z);
    routeMarkerTransform.rotation.set(0, marker.angle, 0);
    routeMarkerTransform.scale.set(0.22, 0.12, 1.1);
    routeMarkerTransform.updateMatrix();
    routeMarkerInstances.setMatrixAt(index, routeMarkerTransform.matrix);
  });
  routeMarkerInstances.instanceMatrix.needsUpdate = true;
  routeMarkerInstances.castShadow = false;
  routeMarkerInstances.receiveShadow = false;
  scene.add(routeMarkerInstances);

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

  // Keep the original relay location so the existing route and interaction range stay familiar.
  const relay = new THREE.Group();
  relay.position.set(0, 0, 10);
  addBox(relay, 1.5, 0.42, 1.25, 0, 0.21, 0, darkMetal);
  addBox(relay, 0.95, 0.9, 0.75, 0, 0.86, 0, rust);
  addBox(relay, 1.18, 0.16, 0.88, 0, 1.39, 0, metal);
  addBox(relay, 0.44, 0.12, 0.16, 0, 1.55, 0.42, darkMetal);
  const relayStatusMaterial = new THREE.MeshStandardMaterial({
    color: 0xf0a16c,
    emissive: 0xc6532f,
    emissiveIntensity: 0.7,
    roughness: 0.35
  });
  const relaySocketMaterial = new THREE.MeshStandardMaterial({
    color: 0x8ff7e9,
    emissive: 0x25bcb1,
    emissiveIntensity: 0.12,
    roughness: 0.3
  });
  addBox(relay, 0.22, 0.16, 0.08, 0, 1.12, 0.4, relayStatusMaterial);
  addBox(relay, 0.28, 0.08, 0.1, 0, 1.56, 0.48, relaySocketMaterial);
  const relayGlow = new THREE.PointLight(0x54dcd2, 0, 8);
  relayGlow.position.set(0, 1.75, 0.65);
  relay.add(relayGlow);
  scene.add(relay);

  const maintenanceClue = createRelayClue(scene, materials);
  createWorkerRemnants(scene, materials);
  const relayFuse = createRelayFuse(
    scene,
    materials,
    maintenanceClue.group.position.clone().add(new THREE.Vector3(-0.15, 0.29, -0.12))
  );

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
  const seedEvent = createSeedEvent(scene, materials);
  const warningEvent = createWarningEvent(scene, materials);
  const characters = createFactoryCharacters(scene, materials, warningEvent);
  const upgradeStation = createUpgradeStation(scene, materials);
  const magneticTargets = createMagneticTargets(scene, materials);
  const chronoAnchor = createChronoAnchor(scene, materials);
  const powerGrid = createPowerGrid(scene, materials);
  const futureMachine = createFutureMachine(scene, materials);
  const futureSalvage = createFutureSalvage(scene);
  salvageables.push(futureSalvage, warningEvent.component);
  const exitGate = createExitGate(scene, materials);
  magneticTargets.push(exitGate.latch);

  const worldState = {
    currentTimeline: "FUTURE",
    missionStep: 0,
    explorationComplete: false,
    relayInvestigated: false,
    maintenanceClueFound: false,
    fuseRecovered: false,
    powerRelayRepaired: false,
    futureChangedSeen: false,
    seedRecovered: false,
    seedPlanted: false,
    rootBridgeCrossed: false,
    warningFound: false,
    warningDelivered: false,
    warningFutureSeen: false,
    warningMachineInspected: false
  };

  return {
    relay,
    relayPosition: relay.position,
    salvageables,
    upgradeStation,
    magneticTargets,
    chronoAnchor,
    maintenanceClue,
    fuseVisuals: { group: relayFuse },
    seedEvent,
    warningEvent,
    characters,
    powerGrid,
    futureMachine,
    futureSalvage,
    exitGate: exitGate.gate,
    exitGateTarget: exitGate.latch,
    exitPosition: new THREE.Vector3(0, 0, 111),
    worldState,
    materials,
    lighting: { sun, hemisphere, coolRim },
    relayVisuals: {
      glow: relayGlow,
      statusMaterial: relayStatusMaterial,
      socketMaterial: relaySocketMaterial,
      socketPosition: new THREE.Vector3(0, 1.57, 0.42)
    }
  };
}
