import * as THREE from 'three'
import { DESTINATIONS } from './destinations'

// A drivable city that doubles as the site menu. A main avenue runs north from
// the start. Each intersection has a side street to the left and to the right,
// and each side street ends at a lot for one section of the site. Signals use
// standard 3-section heads and detect the player's car, like real detection.

const ROAD_W = 8
const LANE = 2
const GAP = 32 // distance between intersections along the avenue
const STOP = ROAD_W / 2 + 1.2 // stop line distance from an intersection center
const LOT_X = 26 // lot center distance from the avenue
const LOT_HALF = 8
const SIDE_END = LOT_X - LOT_HALF // where a side street opens into its lot

const COUNT = 4
const zOf = (k) => -k * GAP
const SOUTH_END = 28
const START_Z = SOUTH_END - 6
const NORTH_END = zOf(COUNT - 1) - 24
const BOUNDS = { minX: -LOT_X - LOT_HALF, maxX: LOT_X + LOT_HALF, minZ: NORTH_END + 1, maxZ: SOUTH_END - 1 }

const COLORS = {
  ground: '#ebe5d8',
  road: '#d3ccbf',
  line: '#fbbf24',
  paint: '#fafaf9',
  housing: '#1c1917',
  lit: { R: '#ff3b4f', Y: '#ffc21a', G: '#22e39a' },
  dim: { R: '#4a1d24', Y: '#4a3a12', G: '#123a2c' },
}
const BUILDING_COLORS = ['#fafaf9', '#f5f5f4', '#e7e5e4', '#fde68a', '#fef3c7', '#d6d3d1', '#fed7aa', '#ecfccb']
const NPC_COLORS = ['#0ea5e9', '#10b981', '#f43f5e', '#57534e', '#e7e5e4', '#a855f7']

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))

function mulberry(a) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A polyline with rounded corners, sampled densely so a car can follow it by distance.
function makePath(corners, radius) {
  const P = corners.map(([x, z]) => new THREE.Vector2(x, z))
  const pts = [P[0].clone()]
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i].clone().sub(P[i - 1])
    const b = P[i + 1].clone().sub(P[i])
    const la = a.length()
    const lb = b.length()
    const t = Math.min(radius, la * (i === 1 ? 0.9 : 0.5), lb * (i === P.length - 2 ? 0.9 : 0.5))
    const A = P[i].clone().sub(a.normalize().multiplyScalar(t))
    const B = P[i].clone().add(b.normalize().multiplyScalar(t))
    for (let j = 0; j <= 14; j++) {
      const u = j / 14
      const q = A.clone().multiplyScalar((1 - u) * (1 - u)).add(P[i].clone().multiplyScalar(2 * u * (1 - u))).add(B.clone().multiplyScalar(u * u))
      pts.push(q)
    }
  }
  pts.push(P[P.length - 1].clone())
  const len = [0]
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]))
  return { pts, len, total: len[len.length - 1], hold: null }
}

function samplePath(path, s) {
  const { pts, len } = path
  let i = 1
  while (i < pts.length - 1 && len[i] < s) i++
  const seg = Math.max(1e-6, len[i] - len[i - 1])
  const u = clamp((s - len[i - 1]) / seg, 0, 1)
  // Heading from a short look-ahead so corners don't jitter.
  let j = i
  while (j < pts.length - 1 && pts[j].distanceTo(pts[i - 1]) < 0.4) j++
  const dx = pts[j].x - pts[i - 1].x
  const dz = pts[j].y - pts[i - 1].y
  return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, z: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * u, yaw: Math.atan2(dx, dz) }
}

function flat(w, d, material, x, z, y = 0.01) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.receiveShadow = true
  return m
}

// Text painted on the ground, readable from the camera (top of text faces north).
function groundText(text, { color, width, height, weight = 700, font = 'DM Sans' }) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round((1024 * height) / width)
  const ctx = canvas.getContext('2d')
  let size = canvas.height * 0.78
  ctx.font = `${weight} ${size}px "${font}", sans-serif`
  while (ctx.measureText(text).width > canvas.width * 0.94 && size > 10) {
    size -= 4
    ctx.font = `${weight} ${size}px "${font}", sans-serif`
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + size * 0.04)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
}

function makeCar(color) {
  const car = new THREE.Group()
  const mat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...extra })

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 3.8), mat(color))
  body.position.y = 0.62
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 2), mat('#1c1917', { roughness: 0.2 }))
  cabin.position.set(0, 1.2, -0.2)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 1.55), mat(color))
  roof.position.set(0, 1.52, -0.2)
  car.add(body, cabin, roof)

  const lightGeo = new THREE.BoxGeometry(0.38, 0.2, 0.06)
  const tailMat = new THREE.MeshBasicMaterial({ color: '#be123c' })
  for (const x of [-0.6, 0.6]) {
    const head = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: '#fef9c3' }))
    head.position.set(x, 0.7, 1.91)
    const tail = new THREE.Mesh(lightGeo, tailMat)
    tail.position.set(x, 0.7, -1.91)
    car.add(head, tail)
  }

  const wheels = []
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.32, 14)
  const wheelMat = mat('#292524')
  for (const x of [-0.95, 0.95]) {
    for (const z of [-1.2, 1.2]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat)
      w.rotation.z = Math.PI / 2
      w.position.set(x, 0.4, z)
      car.add(w)
      wheels.push(w)
    }
  }
  car.userData = { wheels, tailMat }
  car.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  return car
}

// A standard 3-section head (red, yellow, green top to bottom) with a backplate.
function makeHead() {
  const head = new THREE.Group()
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.6, 0.7), new THREE.MeshStandardMaterial({ color: COLORS.housing }))
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.55, 3.2, 0.06), new THREE.MeshStandardMaterial({ color: '#0c0a09' }))
  plate.position.z = -0.38
  head.add(housing, plate)
  const lamps = {}
  const lensGeo = new THREE.CircleGeometry(0.32, 20)
  const visorGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.35, 16, 1, true, -Math.PI / 2, Math.PI)
  const visorMat = new THREE.MeshStandardMaterial({ color: COLORS.housing, side: THREE.DoubleSide })
  ;[
    ['R', 0.82],
    ['Y', 0],
    ['G', -0.82],
  ].forEach(([key, y]) => {
    const lens = new THREE.Mesh(lensGeo, new THREE.MeshBasicMaterial({ color: COLORS.dim[key] }))
    lens.position.set(0, y, 0.36)
    const visor = new THREE.Mesh(visorGeo, visorMat)
    visor.rotation.x = Math.PI / 2
    visor.position.set(0, y + 0.05, 0.53)
    head.add(lens, visor)
    lamps[key] = lens
  })
  head.userData.lamps = lamps
  head.scale.setScalar(1.5)
  head.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  return head
}

function setHead(head, state) {
  for (const key of ['R', 'Y', 'G']) {
    head.userData.lamps[key].material.color.set(key === state ? COLORS.lit[key] : COLORS.dim[key])
  }
}

function buildWorld(scene) {
  const colliders = []
  const addBox = (w, h, d, x, z, material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
    m.position.set(x, h / 2, z)
    m.castShadow = true
    m.receiveShadow = true
    scene.add(m)
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 })
    return m
  }

  const groundMat = new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 1 })
  scene.add(flat(260, 320, groundMat, 0, (SOUTH_END + NORTH_END) / 2, 0))

  const roadMat = new THREE.MeshStandardMaterial({ color: COLORS.road, roughness: 1 })
  const lineMat = new THREE.MeshBasicMaterial({ color: COLORS.line })
  const paintMat = new THREE.MeshBasicMaterial({ color: COLORS.paint })

  // Main avenue, with a plaza at each end.
  const aveLen = SOUTH_END - NORTH_END
  scene.add(flat(ROAD_W, aveLen, roadMat, 0, (SOUTH_END + NORTH_END) / 2, 0.012))
  for (let z = SOUTH_END - 2; z > NORTH_END + 2; z -= 3) {
    const nearNode = DESTINATIONS.some((d) => Math.abs(z - zOf(d.k)) < STOP + 1)
    if (!nearNode) scene.add(flat(0.18, 1.4, lineMat, 0, z, 0.02))
  }

  const rand = mulberry(11)
  const blockMats = BUILDING_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }))
  const pick = () => blockMats[(rand() * blockMats.length) | 0]

  for (let k = 0; k < COUNT; k++) {
    const z = zOf(k)
    // Side street across the avenue.
    scene.add(flat(SIDE_END * 2, ROAD_W, roadMat, 0, z, 0.014))
    for (let x = -SIDE_END + 2; x < SIDE_END - 1; x += 3) {
      if (Math.abs(x) > STOP + 1) scene.add(flat(1.4, 0.18, lineMat, x, z, 0.02))
    }
    // Stop lines and crosswalks on all four approaches.
    scene.add(flat(ROAD_W / 2, 0.4, paintMat, LANE, z + STOP, 0.021))
    scene.add(flat(ROAD_W / 2, 0.4, paintMat, -LANE, z - STOP, 0.021))
    scene.add(flat(0.4, ROAD_W / 2, paintMat, -STOP, z + LANE, 0.021))
    scene.add(flat(0.4, ROAD_W / 2, paintMat, STOP, z - LANE, 0.021))
    for (let t = -ROAD_W / 2 + 0.6; t < ROAD_W / 2; t += 0.9) {
      for (const s of [-1, 1]) {
        scene.add(flat(0.45, 1.1, paintMat, t, z + s * (ROAD_W / 2 + 0.7), 0.021))
        scene.add(flat(1.1, 0.45, paintMat, s * (ROAD_W / 2 + 0.7), z + t, 0.021))
      }
    }
  }

  // Lots: one per section, with the name painted big and a building at the back.
  for (const d of DESTINATIONS) {
    const x = d.side * LOT_X
    const z = zOf(d.k)
    const tint = new THREE.Color(COLORS.ground).lerp(new THREE.Color(d.color), 0.14)
    scene.add(flat(LOT_HALF * 2, LOT_HALF * 2, new THREE.MeshStandardMaterial({ color: tint, roughness: 1 }), x, z, 0.013))
    const border = new THREE.MeshBasicMaterial({ color: d.color })
    scene.add(flat(LOT_HALF * 2, 0.25, border, x, z - LOT_HALF, 0.02))
    scene.add(flat(LOT_HALF * 2, 0.25, border, x, z + LOT_HALF, 0.02))
    const label = flat(12, 3, groundText(d.label.toUpperCase(), { color: d.color, width: 12, height: 3 }), x - d.side * 1.5, z + 2.4, 0.03)
    scene.add(label)
    const bldMat = new THREE.MeshStandardMaterial({ color: '#fafaf9', roughness: 0.7 })
    const bx = x + d.side * (LOT_HALF - 2.6)
    addBox(4.6, 4.2, 11, bx, z - 1.5, bldMat)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.35, 11.3), new THREE.MeshStandardMaterial({ color: d.color }))
    roof.position.set(bx, 4.35, z - 1.5)
    roof.castShadow = true
    scene.add(roof)

    // Street name painted on the side street, read on the way in.
    const arrow = d.side < 0 ? '← ' : ''
    const tail = d.side > 0 ? ' →' : ''
    scene.add(flat(9.5, 2.2, groundText(`${arrow}${d.street.toUpperCase()}${tail}`, { color: COLORS.paint, width: 9.5, height: 2.2 }), d.side * (STOP + 7), z + (d.side < 0 ? -LANE : LANE), 0.03))
  }

  // Blocks of buildings between the side streets, plus a ring beyond the lots.
  const fillBlock = (x0, x1, z0, z1, maxH) => {
    const cols = Math.max(1, Math.round((x1 - x0) / 9))
    const rows = Math.max(1, Math.round((z1 - z0) / 8))
    const cw = (x1 - x0) / cols
    const rh = (z1 - z0) / rows
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const cx = x0 + cw * (c + 0.5)
        const cz = z0 + rh * (r + 0.5)
        if (rand() < 0.22) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1, 6), new THREE.MeshStandardMaterial({ color: '#a8a29e' }))
          trunk.position.set(cx, 0.5, cz)
          const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3, 7), new THREE.MeshStandardMaterial({ color: ['#6ee7b7', '#34d399', '#a7f3d0'][(rand() * 3) | 0], flatShading: true }))
          leaves.position.set(cx, 2.4, cz)
          trunk.castShadow = leaves.castShadow = true
          scene.add(trunk, leaves)
          colliders.push({ minX: cx - 0.6, maxX: cx + 0.6, minZ: cz - 0.6, maxZ: cz + 0.6 })
          continue
        }
        const w = cw * (0.72 + rand() * 0.2)
        const d = rh * (0.72 + rand() * 0.2)
        addBox(w, 1.8 + rand() * rand() * maxH, d, cx, cz, pick())
      }
    }
  }

  const edges = [SOUTH_END - 1, ...DESTINATIONS.filter((d) => d.side < 0).map((d) => zOf(d.k)), NORTH_END + 1]
  for (let i = 0; i < edges.length - 1; i++) {
    const zA = edges[i]
    const zB = edges[i + 1]
    const south = i === 0 ? zA : zA - (ROAD_W / 2 + 2)
    const north = i === edges.length - 2 ? zB : zB + ROAD_W / 2 + 2
    const lotSouth = i === 0 ? zA : zA - LOT_HALF - 1
    const lotNorth = i === edges.length - 2 ? zB : zB + LOT_HALF + 1
    for (const s of [-1, 1]) {
      const inner = [ROAD_W / 2 + 2, SIDE_END - 1]
      if (south - north > 3) fillBlock(s < 0 ? -inner[1] : inner[0], s < 0 ? -inner[0] : inner[1], north, south, 6)
      if (lotSouth - lotNorth > 3) fillBlock(s < 0 ? -(LOT_X + LOT_HALF) : SIDE_END + 1, s < 0 ? -(SIDE_END + 1) : LOT_X + LOT_HALF, lotNorth, lotSouth, 5)
    }
  }
  // Outskirts so the edges don't look empty.
  fillBlock(-90, -(LOT_X + LOT_HALF + 2), NORTH_END - 20, SOUTH_END + 20, 8)
  fillBlock(LOT_X + LOT_HALF + 2, 90, NORTH_END - 20, SOUTH_END + 20, 8)
  fillBlock(-ROAD_W * 2.5, ROAD_W * 2.5, NORTH_END - 30, NORTH_END - 2, 6)
  fillBlock(-(LOT_X + LOT_HALF), LOT_X + LOT_HALF, SOUTH_END + 1, SOUTH_END + 30, 4)

  return colliders
}

function buildSignals(scene) {
  const poleMat = new THREE.MeshStandardMaterial({ color: '#57534e' })
  const signals = []

  // Each approach: where the head hangs (far side), which way it faces, its axis,
  // and the detection zone the car has to be in to place a call.
  const approaches = (z) => [
    { axis: 'AVE', head: [LANE, z - ROAD_W / 2 - 1.2], face: 0, pole: [ROAD_W / 2 + 1.4, z - ROAD_W / 2 - 1.2], zone: [LANE, z + STOP + 6, 3.6, 12], dir: [0, -1] },
    { axis: 'AVE', head: [-LANE, z + ROAD_W / 2 + 1.2], face: Math.PI, pole: [-ROAD_W / 2 - 1.4, z + ROAD_W / 2 + 1.2], zone: [-LANE, z - STOP - 6, 3.6, 12], dir: [0, 1] },
    { axis: 'SIDE', head: [ROAD_W / 2 + 1.2, z + LANE], face: -Math.PI / 2, pole: [ROAD_W / 2 + 1.2, z + ROAD_W / 2 + 1.4], zone: [-STOP - 6, z + LANE, 12, 3.6], dir: [1, 0] },
    { axis: 'SIDE', head: [-ROAD_W / 2 - 1.2, z - LANE], face: Math.PI / 2, pole: [-ROAD_W / 2 - 1.2, z - ROAD_W / 2 - 1.4], zone: [STOP + 6, z - LANE, 12, 3.6], dir: [-1, 0] },
  ]

  for (let k = 0; k < COUNT; k++) {
    const z = zOf(k)
    const sg = { k, z, phase: 'AVE', sub: 'G', t: 6 + k * 1.7, elapsed: 0, call: { AVE: false, SIDE: false }, heads: [], zones: [] }
    for (const ap of approaches(z)) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.6, 8), poleMat)
      pole.position.set(ap.pole[0], 3.3, ap.pole[1])
      const armLen = Math.hypot(ap.head[0] - ap.pole[0], ap.head[1] - ap.pole[1])
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, armLen), poleMat)
      arm.position.set((ap.head[0] + ap.pole[0]) / 2, 6.5, (ap.head[1] + ap.pole[1]) / 2)
      arm.lookAt(ap.head[0], 6.5, ap.head[1])
      pole.castShadow = arm.castShadow = true
      const head = makeHead()
      head.position.set(ap.head[0], 4.2, ap.head[1])
      // Tip the head back a little so its three lenses read from the bird's-eye camera.
      head.rotation.order = 'YXZ'
      head.rotation.y = ap.face
      head.rotation.x = -0.55
      scene.add(pole, arm, head)
      sg.heads.push({ head, axis: ap.axis })

      const zoneMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0, depthWrite: false })
      const zone = flat(ap.zone[2], ap.zone[3], zoneMat, ap.zone[0], ap.zone[1], 0.025)
      scene.add(zone)
      sg.zones.push({ mesh: zone, axis: ap.axis, rect: ap.zone, dir: ap.dir })
    }
    signals.push(sg)
  }
  return signals
}

function stepSignals(signals, dt) {
  for (const sg of signals) {
    sg.t -= dt
    sg.elapsed += dt
    const other = sg.phase === 'AVE' ? 'SIDE' : 'AVE'
    if (sg.sub === 'G' && sg.call[other] && sg.elapsed > 1.2) sg.t = Math.min(sg.t, 0)
    if (sg.t <= 0) {
      if (sg.sub === 'G') {
        sg.sub = 'Y'
        sg.t = 1.1
      } else if (sg.sub === 'Y') {
        sg.sub = 'R'
        sg.t = 0.5
      } else {
        sg.phase = other
        sg.sub = 'G'
        sg.elapsed = 0
        sg.call[other] = false
        sg.t = sg.phase === 'AVE' ? 9 : 4
      }
    }
    for (const { head, axis } of sg.heads) setHead(head, sg.phase === axis ? sg.sub : 'R')
  }
}

export function createCity(container, { onEnter, onHud, reduceMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.touchAction = 'none'
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(COLORS.ground)
  scene.add(new THREE.HemisphereLight('#fffbeb', '#d6d3d1', 1.7))
  const sun = new THREE.DirectionalLight('#fff7ed', 2.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 140 })
  sun.shadow.bias = -0.0006
  scene.add(sun, sun.target)

  const colliders = buildWorld(scene)
  const signals = buildSignals(scene)

  // Player car. It runs on rails: north up the avenue, and at each intersection
  // it can turn left or right into a section's lot, then rejoin the avenue.
  const player = {
    mesh: makeCar('#d97706'),
    pos: new THREE.Vector3(LANE, 0, START_Z),
    yaw: Math.PI,
    v: 0,
    mode: 'avenue', // avenue | entering | parked | leaving | wrapping
    path: null,
    s: 0,
    dest: null, // lot being entered or parked in
    queued: 0, // -1 left, 1 right, 0 straight at the next intersection
    autopilot: null,
    waiting: false,
  }
  scene.add(player.mesh)
  const input = { up: false, down: false }

  // Background traffic on the avenue.
  const npcs = NPC_COLORS.map((c, i) => {
    const dir = i % 2 ? 1 : -1
    const mesh = makeCar(c)
    scene.add(mesh)
    // Spread out along the avenue, starting well north of the player.
    return { mesh, dir, x: dir < 0 ? LANE : -LANE, z: NORTH_END + 8 + i * 18, v: 0 }
  })

  const camera = new THREE.PerspectiveCamera(38, 1, 1, 400)
  const camTarget = player.pos.clone()

  const resize = () => {
    const w = container.clientWidth
    const h = container.clientHeight
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }

  const isGreen = (sg, axis, dist) => sg.phase === axis && (sg.sub === 'G' || (sg.sub === 'Y' && dist < 4))

  // Next intersection still ahead of the car on the avenue (northbound).
  const nextK = () => {
    for (let k = 0; k < COUNT; k++) if (player.pos.z > zOf(k) + STOP - 0.1) return k
    return null
  }

  const enterPath = (dest) => {
    const z = zOf(dest.k)
    const inLane = z + (dest.side < 0 ? -LANE : LANE)
    const outLane = z - (inLane - z)
    const loopX = dest.side * (LOT_X + 1)
    return makePath(
      [
        [player.pos.x, player.pos.z],
        [LANE, inLane],
        [loopX, inLane],
        [loopX, outLane],
        [dest.side * (LOT_X - 3), outLane],
      ],
      5
    )
  }

  const leavePath = (dest) => {
    const z = zOf(dest.k)
    const outLane = z + (dest.side < 0 ? LANE : -LANE)
    const path = makePath(
      [
        [player.pos.x, player.pos.z],
        [LANE, outLane],
        [LANE, z - STOP - 6],
      ],
      5
    )
    // Hold at the side street's stop line until the signal turns green.
    const i = path.pts.findIndex((p) => Math.abs(p.x) <= STOP + 2.2)
    path.hold = { s: path.len[i], sg: signals[dest.k], axis: 'SIDE' }
    return path
  }

  const startLeaving = () => {
    if (player.mode !== 'parked') return
    player.mode = 'leaving'
    player.path = leavePath(player.dest)
    player.s = 0
    player.v = 0
  }

  // Move toward a target speed, capped so the car can always stop within `room`.
  const approach = (target, room, dt) => {
    const cap = Math.sqrt(2 * 26 * Math.max(0, room))
    const goal = Math.min(target, cap)
    if (goal > player.v) player.v = Math.min(goal, player.v + 16 * dt)
    else player.v = Math.max(goal, player.v - (goal < player.v - 2 ? 34 : 10) * dt)
  }

  const stepPlayer = (dt) => {
    player.waiting = false

    if (player.mode === 'avenue') {
      const k = nextK()
      const auto = player.autopilot
      if (auto && k === auto.k) player.queued = auto.side
      const want = auto ? 15 : input.up ? 18 : 0
      let room = Infinity

      if (k !== null) {
        const sg = signals[k]
        const stopZ = zOf(k) + STOP + 2.2
        const dist = player.pos.z - stopZ
        if (dist > -0.5 && !isGreen(sg, 'AVE', dist)) {
          room = Math.max(0, dist)
          if (dist < 16) {
            sg.call.AVE = true
            player.waiting = player.v < 0.5
          }
        }
      }
      // Don't rear-end the car ahead.
      for (const n of npcs) {
        if (n.dir < 0 && Math.abs(n.x - LANE) < 1) {
          const gap = player.pos.z - n.z
          if (gap > 0) room = Math.min(room, gap - 6)
        }
      }

      if (input.down && !auto) player.v = Math.max(0, player.v - 34 * dt)
      else approach(want, room, dt)
      player.pos.z -= player.v * dt
      player.yaw = Math.PI

      // At the turn point, commit to the queued turn.
      if (k !== null && player.queued && player.pos.z <= zOf(k) + STOP) {
        const dest = DESTINATIONS.find((d) => d.k === k && d.side === player.queued)
        player.queued = 0
        player.mode = 'entering'
        player.dest = dest
        player.path = enterPath(dest)
        player.s = 0
      } else if (k !== null && player.pos.z <= zOf(k) + STOP) {
        player.queued = 0
      }

      // The avenue loops: past the last block the car comes back in at the start.
      if (player.pos.z < NORTH_END + 10) {
        player.mode = 'wrapping'
        renderer.domElement.style.transition = 'opacity .28s ease'
        renderer.domElement.style.opacity = '0'
        setTimeout(() => {
          player.pos.set(LANE, 0, START_Z)
          player.mode = 'avenue'
          snapCamera = true
          renderer.domElement.style.opacity = '1'
        }, 300)
      }
    } else if (player.mode === 'entering' || player.mode === 'leaving') {
      const path = player.path
      // Entering, brake to park at the end; leaving, the path merges into the avenue so keep rolling.
      let room = player.mode === 'entering' ? path.total - player.s : Infinity
      if (path.hold && player.s < path.hold.s + 0.5) {
        const dist = path.hold.s - player.s
        if (!isGreen(path.hold.sg, path.hold.axis, dist)) {
          room = Math.min(room, Math.max(0, dist))
          if (dist < 16) path.hold.sg.call[path.hold.axis] = true
          player.waiting = player.v < 0.5
        }
      }
      approach(10, room, dt)
      player.s = Math.min(path.total, player.s + player.v * dt)
      const { x, z, yaw } = samplePath(path, player.s)
      player.pos.set(x, 0, z)
      player.yaw = yaw

      if (player.s >= path.total - 0.05) {
        if (player.mode === 'entering') {
          player.mode = 'parked'
          player.v = 0
          const dest = player.dest
          if (player.autopilot && player.autopilot.id !== dest.id) startLeaving()
          else {
            player.autopilot = null
            onEnter?.(dest)
          }
        } else {
          player.mode = 'avenue'
          player.dest = null
          player.yaw = Math.PI
        }
      }
    } else if (player.mode === 'parked') {
      player.v = 0
      if (input.up || (player.autopilot && player.autopilot.id !== player.dest?.id)) startLeaving()
    }

    player.mesh.position.copy(player.pos)
    player.mesh.rotation.y = player.yaw
    player.mesh.userData.tailMat.color.set(player.waiting || input.down ? '#ff2d55' : '#be123c')
    for (const w of player.mesh.userData.wheels) w.rotation.x += (player.v * dt) / 0.4
  }

  // Detection: a car inside an approach zone, heading toward the intersection, lights it up.
  const detect = () => {
    const fx = Math.sin(player.yaw)
    const fz = Math.cos(player.yaw)
    for (const sg of signals) {
      for (const zn of sg.zones) {
        const [cx, cz, w, d] = zn.rect
        const inside = Math.abs(player.pos.x - cx) < w / 2 && Math.abs(player.pos.z - cz) < d / 2
        const toward = fx * zn.dir[0] + fz * zn.dir[1] > 0.4
        const on = inside && toward
        zn.mesh.material.opacity += ((on ? 0.38 : 0) - zn.mesh.material.opacity) * 0.2
        if (on && !(sg.phase === zn.axis && sg.sub === 'G')) sg.call[zn.axis] = true
      }
    }
  }

  let hudKey = ''
  const reportHud = () => {
    const k = player.mode === 'avenue' ? nextK() : null
    const hud = {
      mode: player.mode,
      next: k,
      queued: player.queued,
      waiting: player.waiting,
      lot: player.dest?.id ?? null,
      autopilot: player.autopilot?.id ?? null,
    }
    const key = JSON.stringify(hud)
    if (key !== hudKey) {
      hudKey = key
      onHud?.(hud)
    }
  }

  const stepNpcs = (dt) => {
    for (const n of npcs) {
      let limit = Infinity
      for (const sg of signals) {
        const stopZ = sg.z - n.dir * STOP
        const ahead = (stopZ - n.z) * n.dir
        const green = sg.phase === 'AVE' && (sg.sub === 'G' || (sg.sub === 'Y' && ahead < 3))
        if (ahead > -0.5 && ahead < 14 && !green) limit = Math.min(limit, ahead)
      }
      for (const o of npcs) {
        if (o === n || o.dir !== n.dir) continue
        const ahead = (o.z - n.z) * n.dir
        if (ahead > 0) limit = Math.min(limit, ahead - 6)
      }
      // Yield to the player anywhere just ahead, including mid-turn in an intersection.
      if (Math.abs(player.pos.x - n.x) < 5) {
        const ahead = (player.pos.z - n.z) * n.dir
        if (ahead > -1) limit = Math.min(limit, ahead - 8)
      }
      const target = reduceMotion ? 0 : clamp(limit * 1.5, 0, 11)
      n.v += (target - n.v) * Math.min(1, dt * 3)
      n.z += n.v * n.dir * dt
      // Wrap to the other end, but never right next to the player.
      const respawn = n.dir < 0 ? SOUTH_END - 3 : NORTH_END + 3
      const past = n.dir < 0 ? n.z < NORTH_END + 3 : n.z > SOUTH_END - 3
      if (past && Math.abs(player.pos.z - respawn) > 18) n.z = respawn
      n.mesh.position.set(n.x, 0, n.z)
      n.mesh.rotation.y = n.dir < 0 ? Math.PI : 0
      for (const w of n.mesh.userData.wheels) w.rotation.x += (n.v * dt) / 0.4
    }
  }

  // GTA-style bird's-eye camera, kept a little ahead of the car so the next block is in view.
  let snapCamera = true
  const placeCamera = (dt) => {
    const ahead = player.mode === 'parked' ? 0 : 7 + player.v * 0.3
    const look = player.pos.clone().add(new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(ahead))
    if (snapCamera) {
      camTarget.copy(look)
      snapCamera = false
    } else camTarget.lerp(look, Math.min(1, dt * 2.5))
    const narrow = clamp(1.4 / camera.aspect, 1, 2)
    const height = (44 + player.v * 0.5) * narrow
    camera.position.set(camTarget.x, height, camTarget.z + height * 0.3)
    camera.lookAt(camTarget.x, 0, camTarget.z)
    sun.position.set(camTarget.x + 25, 50, camTarget.z + 15)
    sun.target.position.set(camTarget.x, 0, camTarget.z)
  }

  for (let i = 0; i < 120; i++) {
    stepSignals(signals, 1 / 30)
    stepNpcs(1 / 30)
  }
  resize()
  stepPlayer(0)
  placeCamera(1)
  reportHud()
  renderer.render(scene, camera)

  let raf = 0
  let last = performance.now()
  let visible = true
  const loop = (now) => {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!visible || document.hidden) return
    stepPlayer(dt)
    detect()
    stepSignals(signals, dt)
    stepNpcs(dt)
    placeCamera(dt)
    reportHud()
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(loop)

  const ro = new ResizeObserver(() => {
    resize()
    renderer.render(scene, camera)
  })
  ro.observe(container)

  return {
    setInput(key, down) {
      if (key === 'up' || key === 'down') {
        input[key] = down
        if (down) player.autopilot = null
        return
      }
      if (!down || player.mode !== 'avenue') return
      // Left/right signals the turn at the next intersection; press again to cancel.
      player.autopilot = null
      const side = key === 'left' ? -1 : 1
      player.queued = player.queued === side ? 0 : side
    },
    setVisible(v) {
      visible = v
    },
    // Drive to a lot on autopilot (from the street directory).
    goto(id) {
      const dest = DESTINATIONS.find((d) => d.id === id)
      if (!dest) return
      if (player.mode === 'parked' && player.dest?.id === id) {
        onEnter?.(dest)
        return
      }
      player.autopilot = dest
    },
    leave() {
      startLeaving()
    },
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) {
          if (o.material.map) o.material.map.dispose()
          o.material.dispose()
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
