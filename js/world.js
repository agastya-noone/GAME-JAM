import * as THREE from "three";

function addBox(parent, width, height, depth, x, y, z, material, rotationY = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    material
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotationY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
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

export function createWorld(scene) {
  const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x414844,
    roughness: 0.96,
    metalness: 0.08
  });
  const concrete = new THREE.MeshStandardMaterial({
    color: 0x555d58,
    roughness: 0.9
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x303a38,
    roughness: 0.78,
    metalness: 0.42
  });
  const rust = new THREE.MeshStandardMaterial({
    color: 0x765d49,
    roughness: 0.88,
    metalness: 0.25
  });
  const cyan = new THREE.MeshStandardMaterial({
    color: 0x84f2e6,
    emissive: 0x28c8bc,
    emissiveIntensity: 1.8,
    roughness: 0.32
  });

  scene.background = new THREE.Color(0x89928d);
  scene.fog = new THREE.Fog(0x89928d, 35, 145);

  const hemisphere = new THREE.HemisphereLight(0xc5d5d0, 0x373a35, 2.1);
  scene.add(hemisphere);

  const sun = new THREE.DirectionalLight(0xffdfb5, 2.2);
  sun.position.set(-24, 38, -18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45;
  sun.shadow.camera.bottom = -45;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Tall remnants frame the open starting area without blocking the route ahead.
  for (const side of [-1, 1]) {
    for (let index = 0; index < 5; index += 1) {
      const z = -24 + index * 13;
      const x = side * (18 + (index % 2) * 4);
      const height = 7 + (index % 3) * 2;
      addBox(scene, 3.4, height, 3.2, x, height / 2, z, concrete, index * 0.13);
      addBox(
        scene, 4.1, 0.5, 4, x, height * 0.7, z + 1.5, darkMetal, index * 0.13
      );
      addBox(
        scene, 0.5, 1.2, 0.5, x + side * 0.65, height + 0.5, z, rust
      );
    }
  }

  // A distant, broken gantry gives the flat horizon a recognizable silhouette.
  for (const side of [-1, 1]) {
    addBox(scene, 2, 12, 2, side * 25, 6, 43, darkMetal);
  }
  addBox(scene, 52, 1.6, 2, 0, 12, 43, rust);
  addBox(scene, 18, 1, 2, -13, 11, 43, darkMetal, 0.18);

  const random = makeRandom(43821);
  for (let index = 0; index < 52; index += 1) {
    const angle = random() * Math.PI * 2;
    const distance = 10 + random() * 48;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (Math.abs(x) < 9 && z > -12 && z < 22) {
      continue;
    }

    const size = 0.35 + random() * 1.2;
    const isRock = random() > 0.48;
    const shape = isRock
      ? new THREE.DodecahedronGeometry(size, 0)
      : new THREE.BoxGeometry(size * 1.7, size * 0.55, size);
    const object = new THREE.Mesh(shape, isRock ? concrete : rust);
    object.position.set(x, size * (isRock ? 0.35 : 0.28), z);
    object.rotation.set(random() * 0.3, random() * Math.PI, random() * 0.2);
    object.castShadow = true;
    object.receiveShadow = true;
    scene.add(object);

    if (!isRock && index % 4 === 0) {
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, size * 2, 7),
        darkMetal
      );
      pipe.position.set(x + size * 0.8, 0.2, z);
      pipe.rotation.z = Math.PI / 2;
      pipe.castShadow = true;
      scene.add(pipe);
    }
  }

  const relay = new THREE.Group();
  relay.position.set(0, 0, 10);
  addBox(relay, 1.4, 0.38, 1.1, 0, 0.19, 0, darkMetal);
  addBox(relay, 0.9, 0.85, 0.72, 0, 0.78, 0, rust);
  addBox(relay, 1.12, 0.14, 0.84, 0, 1.27, 0, darkMetal);

  const relayLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 6),
    cyan
  );
  relayLight.position.set(0, 1.42, 0.39);
  relayLight.castShadow = true;
  relay.add(relayLight);

  const relayGlow = new THREE.PointLight(0x54dcd2, 5, 6);
  relayGlow.position.set(0, 1.7, 0.8);
  relay.add(relayGlow);
  scene.add(relay);

  return {
    relay,
    relayPosition: relay.position
  };
}
