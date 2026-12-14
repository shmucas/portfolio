import * as THREE from 'three'

// Street life for the city: sidewalks, streetlights, signal cabinets, and
// pedestrians walking the blocks. Layout numbers come from cityScene.

const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#5c3a21']
const SHIRTS = ['#e11d48', '#0ea5e9', '#f59e0b', '#10b981', '#a855f7', '#f5f5f4', '#1e3a8a', '#ea580c', '#64748b']
const PANTS = ['#1c1917', '#1e293b', '#44403c', '#334155', '#78350f']

function rng(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Soft round light pool, drawn additively on the ground.
export function glowMaterial(color = '#ffd89b', opacity = 0.55) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.35)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  return new THREE.MeshBasicMaterial({
    map: tex,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
}

function groundPlane(w, d, material, x, z, y) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.receiveShadow = true
  return m
}

function makePerson(rand) {
  const p = new THREE.Group()
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
  const pants = mat(PANTS[(rand() * PANTS.length) | 0])
  const legGeo = new THREE.BoxGeometry(0.16, 0.75, 0.18)
  legGeo.translate(0, -0.375, 0)
  const legs = [-0.11, 0.11].map((x) => {
    const leg = new THREE.Mesh(legGeo, pants)
    leg.position.set(x, 0.78, 0)
    p.add(leg)
    return leg
  })
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), mat(SHIRTS[(rand() * SHIRTS.length) | 0]))
  body.position.y = 1.1
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(SKIN[(rand() * SKIN.length) | 0]))
  head.position.y = 1.58
  p.add(body, head)
  p.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  p.userData.legs = legs
  return p
}

export function buildStreetLife(scene, L) {
  const { ROAD_W, STOP, SIDE_END, SOUTH_END, NORTH_END, COUNT, zOf } = L
  const rand = rng(42)
  const near = (z) => {
    for (let k = 0; k < COUNT; k++) if (Math.abs(z - zOf(k)) < ROAD_W / 2 + 4) return true
    return false
  }

  // Sidewalks with a light curb along every road edge.
  const walkMat = new THREE.MeshStandardMaterial({ color: '#4d4843', roughness: 1 })
  const curbMat = new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 1 })
  const len = SOUTH_END - NORTH_END
  const midZ = (SOUTH_END + NORTH_END) / 2
  for (const s of [-1, 1]) {
    scene.add(groundPlane(2, len, walkMat, s * (ROAD_W / 2 + 1), midZ, 0.011))
    scene.add(groundPlane(0.22, len, curbMat, s * (ROAD_W / 2 + 0.11), midZ, 0.016))
  }
  for (let k = 0; k < COUNT; k++) {
    const z = zOf(k)
    for (const sx of [-1, 1]) {
      const x0 = ROAD_W / 2
      const w = SIDE_END - x0
      for (const sz of [-1, 1]) {
        scene.add(groundPlane(w, 2, walkMat, sx * (x0 + w / 2), z + sz * (ROAD_W / 2 + 1), 0.0115))
        scene.add(groundPlane(w, 0.22, curbMat, sx * (x0 + w / 2), z + sz * (ROAD_W / 2 + 0.11), 0.017))
      }
    }
  }

  // Streetlights mid-block on both sides, each with a warm pool of light.
  const poleMat = new THREE.MeshStandardMaterial({ color: '#292524' })
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe2a8', toneMapped: false })
  const pool = glowMaterial('#ffcf8a', 0.42)
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 5.2, 6)
  const armGeo = new THREE.BoxGeometry(1.4, 0.08, 0.08)
  const bulbGeo = new THREE.BoxGeometry(0.6, 0.14, 0.3)
  const lamp = (x, z, toward) => {
    const pole = new THREE.Mesh(poleGeo, poleMat)
    pole.position.set(x, 2.6, z)
    const arm = new THREE.Mesh(armGeo, poleMat)
    arm.position.set(x + toward * 0.7, 5.15, z)
    const bulb = new THREE.Mesh(bulbGeo, bulbMat)
    bulb.position.set(x + toward * 1.25, 5.05, z)
    const glow = groundPlane(9, 9, pool, x + toward * 1.6, z, 0.03)
    pole.castShadow = true
    scene.add(pole, arm, bulb, glow)
  }
  let side = 1
  for (let z = SOUTH_END - 4; z > NORTH_END + 4; z -= 11) {
    if (near(z)) continue
    lamp(side * (ROAD_W / 2 + 1.7), z, -side)
    side = -side
  }
  for (let k = 0; k < COUNT; k++) {
    for (const sx of [-1, 1]) lamp(sx * (SIDE_END - 5), zOf(k) + ROAD_W / 2 + 1.7, 0)
  }

  // A signal controller cabinet on the near corner of every intersection.
  const cabMat = new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.5, metalness: 0.3 })
  const padMat = new THREE.MeshStandardMaterial({ color: '#8a847d', roughness: 1 })
  const ventMat = new THREE.MeshStandardMaterial({ color: '#57534e' })
  const ledMat = new THREE.MeshBasicMaterial({ color: '#22e39a', toneMapped: false })
  for (let k = 0; k < COUNT; k++) {
    const x = -(ROAD_W / 2 + 1.45)
    const z = zOf(k) + ROAD_W / 2 + 2.6
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 1.1), padMat)
    pad.position.set(x, 0.06, z)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.55, 0.75), cabMat)
    cab.position.set(x, 0.9, z)
    cab.castShadow = true
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.45), ventMat)
    vent.position.set(x + 0.48, 1.3, z)
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.07), ledMat)
    led.position.set(x + 0.48, 1.55, z + 0.25)
    scene.add(pad, cab, vent, led)
  }

  // Pedestrians: walking the avenue sidewalks and the side streets.
  const peds = []
  const addPed = (a, b) => {
    const mesh = makePerson(rand)
    scene.add(mesh)
    peds.push({ mesh, a, b, t: rand(), dir: rand() < 0.5 ? 1 : -1, speed: 1.1 + rand() * 0.7, phase: rand() * 6, pause: 0 })
  }
  const walkX = ROAD_W / 2 + 0.6
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1
    addPed(new THREE.Vector2(s * walkX, SOUTH_END - 2), new THREE.Vector2(s * walkX, NORTH_END + 2))
  }
  for (let k = 0; k < COUNT; k++) {
    for (const sx of [-1, 1]) {
      const sz = rand() < 0.5 ? 1 : -1
      const z = zOf(k) + sz * (ROAD_W / 2 + 0.6)
      addPed(new THREE.Vector2(sx * (STOP + 1), z), new THREE.Vector2(sx * (SIDE_END - 1), z))
    }
  }

  const tmp = new THREE.Vector2()
  const step = (dt, player) => {
    for (const p of peds) {
      const segLen = p.a.distanceTo(p.b)
      tmp.lerpVectors(p.a, p.b, p.t)
      // Stop and wait when the player's car is close.
      const close = Math.hypot(player.x - tmp.x, player.z - tmp.y) < 4.2
      const moving = !close
      if (moving) {
        p.t += (p.dir * p.speed * dt) / segLen
        if (p.t > 1 || p.t < 0) {
          p.t = Math.min(1, Math.max(0, p.t))
          p.dir = -p.dir
        }
        p.phase += dt * p.speed * 5.5
      }
      tmp.lerpVectors(p.a, p.b, p.t)
      const swing = moving ? Math.sin(p.phase) * 0.55 : 0
      p.mesh.userData.legs[0].rotation.x = swing
      p.mesh.userData.legs[1].rotation.x = -swing
      p.mesh.position.set(tmp.x, moving ? Math.abs(Math.cos(p.phase)) * 0.05 : 0, tmp.y)
      p.mesh.rotation.y = Math.atan2((p.b.x - p.a.x) * p.dir, (p.b.y - p.a.y) * p.dir)
    }
  }

  return { step }
}
