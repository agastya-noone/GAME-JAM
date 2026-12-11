const PLAYER_RADIUS = 0.55;

export class CollisionWorld {
  constructor(colliders, radius = PLAYER_RADIUS) {
    this.colliders = colliders;
    this.radius = radius;
    this.result = { x: 0, z: 0, blockedX: false, blockedZ: false };
  }

  resolve(position, targetX, targetZ, feetY, height) {
    let x = position.x;
    let z = position.z;
    let blockedX = false;
    let blockedZ = false;
    const deltaX = targetX - x;
    const deltaZ = targetZ - z;
    const distance = Math.max(Math.abs(deltaX), Math.abs(deltaZ));
    const stepCount = Math.max(1, Math.ceil(distance / (this.radius * 0.2)));
    const stepX = deltaX / stepCount;
    const stepZ = deltaZ / stepCount;

    for (let step = 0; step < stepCount; step += 1) {
      const nextX = x + stepX;
      if (this.isBlocked(nextX, z, feetY, height)) {
        blockedX = true;
      } else {
        x = nextX;
      }

      const nextZ = z + stepZ;
      if (this.isBlocked(x, nextZ, feetY, height)) {
        blockedZ = true;
      } else {
        z = nextZ;
      }
    }

    this.result.x = x;
    this.result.z = z;
    this.result.blockedX = blockedX;
    this.result.blockedZ = blockedZ;
    return this.result;
  }

  isBlocked(x, z, feetY, height) {
    const radius = this.radius;
    const topY = feetY + height;

    for (const collider of this.colliders) {
      if (
        topY <= collider.minY ||
        feetY >= collider.maxY ||
        x + radius <= collider.minX ||
        x - radius >= collider.maxX ||
        z + radius <= collider.minZ ||
        z - radius >= collider.maxZ
      ) {
        continue;
      }

      if (collider.object && !isVisibleInScene(collider.object)) {
        continue;
      }

      const closestX = Math.max(collider.minX, Math.min(x, collider.maxX));
      const closestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
      const distanceX = x - closestX;
      const distanceZ = z - closestZ;
      if (distanceX * distanceX + distanceZ * distanceZ < radius * radius) {
        return true;
      }
    }

    return false;
  }
}

function isVisibleInScene(object) {
  for (let current = object; current; current = current.parent) {
    if (!current.visible) {
      return false;
    }
  }

  return true;
}
