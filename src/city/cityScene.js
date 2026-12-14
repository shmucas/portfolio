import * as THREE from 'three'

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

export const DESTINATIONS = [
  { id: 'about', label: 'About', k: 0, side: -1, color: '#d97706' },
  { id: 'experience', label: 'Experience', k: 0, side: 1, color: '#059669' },
  { id: 'projects', label: 'Projects', k: 1, side: -1, color: '#0284c7' },
  { id: 'skills', label: 'Skills', k: 1, side: 1, color: '#7c3aed' },
  { id: 'volunteer', label: 'Volunteering', k: 2, side: -1, color: '#e11d48' },
  { id: 'photography', label: 'Photography', k: 2, side: 1, color: '#ea580c' },
  { id: 'now', label: 'Now', k: 3, side: -1, color: '#0d9488' },
  { id: 'contact', label: 'Contact', k: 3, side: 1, color: '#44403c' },
]

const COUNT = 4
const zOf = (k) => -k * GAP
const SOUTH_END = 28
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
    scene.add(flat(9.5, 2.2, groundText(`${arrow}${d.label.toUpperCase()}${tail}`, { color: COLORS.paint, width: 9.5, height: 2.2 }), d.side * (STOP + 7), z + (d.side < 0 ? -LANE : LANE), 0.03))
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

export function createCity(container, { onEnter, reduceMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.touchAction = 'pan-y'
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

  // Player car.
  const player = {
    mesh: makeCar('#d97706'),
    pos: new THREE.Vector3(LANE, 0, SOUTH_END - 6),
    yaw: Math.PI,
    v: 0,
    route: null,
    inLot: null,
  }
  scene.add(player.mesh)
  const input = { up: false, down: false, left: false, right: false }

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

  const blocked = (x, z, r) => {
    if (x < BOUNDS.minX + r || x > BOUNDS.maxX - r || z < BOUNDS.minZ + r || z > BOUNDS.maxZ - r) return true
    if (colliders.some((c) => x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r)) return true
    // Only block when the move brings the car closer to another car, so it can always back away.
    return npcs.some((n) => {
      const next = Math.hypot(n.x - x, n.z - z)
      return next < r + 1.2 && next < Math.hypot(n.x - player.pos.x, n.z - player.pos.z)
    })
  }

  // Waypoints from wherever the car is to a destination lot, keeping to the right lane.
  const planRoute = (dest) => {
    const pts = []
    const { x, z } = player.pos
    const tz = zOf(dest.k)
    if (Math.abs(x) > ROAD_W / 2 + 1) {
      const s = Math.sign(x)
      const k = Math.round(-z / GAP)
      const kz = zOf(clamp(k, 0, COUNT - 1))
      if (k === dest.k && s === dest.side) {
        pts.push(new THREE.Vector3(dest.side * LOT_X, 0, tz))
        return pts
      }
      const lane = kz + (s < 0 ? LANE : -LANE)
      pts.push(new THREE.Vector3(s * (STOP + 4), 0, lane))
      if (tz < kz) pts.push(new THREE.Vector3(LANE, 0, kz - STOP))
      else if (tz > kz) pts.push(new THREE.Vector3(-LANE, 0, kz + STOP))
    }
    const startZ = pts.length ? pts[pts.length - 1].z : z
    const north = tz < startZ - 1
    const laneX = north ? LANE : -LANE
    if (Math.abs(tz - startZ) > 1) pts.push(new THREE.Vector3(laneX, 0, tz + (north ? STOP + 3 : -(STOP + 3))))
    const sideLane = tz + (dest.side < 0 ? -LANE : LANE)
    pts.push(new THREE.Vector3(dest.side * (STOP + 3), 0, sideLane))
    pts.push(new THREE.Vector3(dest.side * (SIDE_END - 2), 0, sideLane))
    pts.push(new THREE.Vector3(dest.side * LOT_X, 0, tz))
    return pts
  }

  const stepPlayer = (dt) => {
    let throttle = 0
    let steer = 0
    const manual = input.up || input.down || input.left || input.right
    if (manual) player.route = null

    if (player.route) {
      const wp = player.route[0]
      const dx = wp.x - player.pos.x
      const dz = wp.z - player.pos.z
      const dist = Math.hypot(dx, dz)
      const diff = wrapAngle(Math.atan2(dx, dz) - player.yaw)
      steer = clamp(diff * 2.2, -1, 1)
      const last = player.route.length === 1
      const target = last ? clamp(dist * 1.2, 0, 10) : Math.abs(diff) > 0.5 ? 6 : 14
      throttle = player.v < target - 0.5 ? 1 : player.v > target + 1 ? -1 : 0
      if (dist < (last ? 1.2 : 3)) {
        player.route.shift()
        if (!player.route.length) player.route = null
      }
    } else {
      throttle = (input.up ? 1 : 0) - (input.down ? 1 : 0)
      steer = (input.left ? 1 : 0) - (input.right ? 1 : 0)
    }

    if (throttle > 0) player.v += 18 * dt
    else if (throttle < 0) player.v -= (player.v > 0 ? 32 : 12) * dt
    else player.v -= Math.sign(player.v) * Math.min(Math.abs(player.v), 8 * dt)
    player.v = clamp(player.v, -8, 22)
    player.yaw += steer * 2.4 * clamp(player.v / 7, -1, 1) * dt

    const nx = player.pos.x + Math.sin(player.yaw) * player.v * dt
    const nz = player.pos.z + Math.cos(player.yaw) * player.v * dt
    if (blocked(nx, nz, 1.6)) {
      // Autopilot waits for the way to clear; a manual driver bounces off.
      player.v = player.route ? 0 : player.v * -0.25
    } else {
      player.pos.set(nx, 0, nz)
    }

    player.mesh.position.copy(player.pos)
    player.mesh.rotation.y = player.yaw
    player.mesh.userData.tailMat.color.set(throttle < 0 && player.v > 0 ? '#ff2d55' : '#be123c')
    for (const w of player.mesh.userData.wheels) w.rotation.x += (player.v * dt) / 0.4

    // Entering a lot opens that section.
    const lot = DESTINATIONS.find(
      (d) => Math.abs(player.pos.x - d.side * LOT_X) < LOT_HALF && Math.abs(player.pos.z - zOf(d.k)) < LOT_HALF && Math.sign(player.pos.x) === d.side
    )
    if (lot && player.inLot !== lot.id) {
      player.inLot = lot.id
      onEnter?.(lot)
    } else if (!lot) {
      player.inLot = null
    }
  }

  // Detection: a car inside an approach zone, heading toward the intersection, places a call.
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

  const placeCamera = (dt) => {
    const look = player.pos.clone().add(new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(player.v * 0.35))
    camTarget.lerp(look, Math.min(1, dt * 3))
    const narrow = clamp(1.5 / camera.aspect, 1, 1.9)
    const height = (58 + Math.abs(player.v) * 0.8) * narrow
    camera.position.set(camTarget.x, height, camTarget.z + height * 0.38)
    camera.lookAt(camTarget.x, 0, camTarget.z - 2)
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
      if (key in input) input[key] = down
    },
    setVisible(v) {
      visible = v
    },
    goto(id) {
      const dest = DESTINATIONS.find((d) => d.id === id)
      if (!dest) return
      player.inLot = null
      player.route = planRoute(dest)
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
