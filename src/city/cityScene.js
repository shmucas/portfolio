import * as THREE from 'three'

// A small low-poly city: a 3x3 grid of signalized intersections, buildings and
// trees on the blocks, and cars that follow the signals. The amber car is the
// hero and the camera follows it.

const S = 14 // distance between intersections
const HALF = 3.2 // half the road width; also where stop lines sit
const LANE = 1.1 // lane offset from the center line
const N = 3 // intersections per side

const COLORS = {
  ground: '#f3efe7',
  road: '#e2ddd5',
  line: '#fcd34d',
  zebra: '#fafaf9',
  green: '#10b981',
  amber: '#f59e0b',
  red: '#f43f5e',
}
const BUILDING_COLORS = ['#fafaf9', '#f5f5f4', '#e7e5e4', '#fde68a', '#fef3c7', '#d6d3d1', '#fcd34d', '#fed7aa']
const NPC_COLORS = ['#0ea5e9', '#10b981', '#f43f5e', '#57534e', '#e7e5e4']

const nodePos = (i, j) => new THREE.Vector3((i - 1) * S, 0, (j - 1) * S)

function neighbors(i, j) {
  return [
    [i + 1, j],
    [i - 1, j],
    [i, j + 1],
    [i, j - 1],
  ].filter(([a, b]) => a >= 0 && a < N && b >= 0 && b < N)
}

function makeCar(color) {
  const car = new THREE.Group()
  const mat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...extra })

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 3.6), mat(color))
  body.position.y = 0.6
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.9), mat('#1c1917', { roughness: 0.25 }))
  cabin.position.set(0, 1.15, -0.15)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.5), mat(color))
  roof.position.set(0, 1.47, -0.15)
  car.add(body, cabin, roof)

  const lightGeo = new THREE.BoxGeometry(0.35, 0.18, 0.06)
  for (const x of [-0.6, 0.6]) {
    const head = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: '#fef9c3' }))
    head.position.set(x, 0.68, 1.81)
    const tail = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: '#e11d48' }))
    tail.position.set(x, 0.68, -1.81)
    car.add(head, tail)
  }

  const wheels = []
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14)
  const wheelMat = mat('#292524')
  for (const x of [-0.92, 0.92]) {
    for (const z of [-1.15, 1.15]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat)
      w.rotation.z = Math.PI / 2
      w.position.set(x, 0.38, z)
      car.add(w)
      wheels.push(w)
    }
  }
  car.userData.wheels = wheels
  car.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  return car
}

function buildCity(scene) {
  const span = (N - 1) * S
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(span + S * 3, span + S * 3),
    new THREE.MeshStandardMaterial({ color: COLORS.ground, roughness: 1 })
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  const roadMat = new THREE.MeshStandardMaterial({ color: COLORS.road, roughness: 1 })
  const lineMat = new THREE.MeshBasicMaterial({ color: COLORS.line })
  const zebraMat = new THREE.MeshBasicMaterial({ color: COLORS.zebra })
  const roadLen = span + S * 1.6

  for (let k = 0; k < N; k++) {
    const c = (k - 1) * S
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, HALF * 2), roadMat)
    ew.rotation.x = -Math.PI / 2
    ew.position.set(0, 0.01, c)
    ew.receiveShadow = true
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, roadLen), roadMat)
    ns.rotation.x = -Math.PI / 2
    ns.position.set(c, 0.012, 0)
    ns.receiveShadow = true
    scene.add(ew, ns)

    // Dashed center lines between intersections.
    for (let d = -roadLen / 2; d < roadLen / 2; d += 2.2) {
      const nearNode = [-1, 0, 1].some((n) => Math.abs(d + 0.5 - n * S) < HALF + 0.6)
      if (nearNode) continue
      const a = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.14), lineMat)
      a.rotation.x = -Math.PI / 2
      a.position.set(d + 0.5, 0.02, c)
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1), lineMat)
      b.rotation.x = -Math.PI / 2
      b.position.set(c, 0.02, d + 0.5)
      scene.add(a, b)
    }
  }

  // Crosswalk stripes on each approach.
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const p = nodePos(i, j)
      for (let t = -HALF + 0.5; t < HALF; t += 0.8) {
        for (const side of [-1, 1]) {
          const a = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.9), zebraMat)
          a.rotation.x = -Math.PI / 2
          a.position.set(p.x + t, 0.021, p.z + side * (HALF + 0.6))
          const b = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.4), zebraMat)
          b.rotation.x = -Math.PI / 2
          b.position.set(p.x + side * (HALF + 0.6), 0.021, p.z + t)
          scene.add(a, b)
        }
      }
    }
  }

  // Buildings and trees on every block, including a ring of outer blocks.
  const rand = mulberry(7)
  const blockMats = BUILDING_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }))
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#a8a29e' })
  const leafMats = ['#6ee7b7', '#34d399', '#a7f3d0'].map((c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true }))
  const usable = S - HALF * 2 - 1.6

  for (let bi = -2; bi <= 1; bi++) {
    for (let bj = -2; bj <= 1; bj++) {
      const cx = (bi + 0.5) * S
      const cz = (bj + 0.5) * S
      const cells = 2
      const cell = usable / cells
      for (let a = 0; a < cells; a++) {
        for (let b = 0; b < cells; b++) {
          const x = cx - usable / 2 + cell * (a + 0.5)
          const z = cz - usable / 2 + cell * (b + 0.5)
          if (rand() < 0.28) {
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.9, 6), trunkMat)
            trunk.position.set(x, 0.45, z)
            const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 7), leafMats[(rand() * 3) | 0])
            leaves.position.set(x, 2, z)
            trunk.castShadow = leaves.castShadow = true
            scene.add(trunk, leaves)
            continue
          }
          const h = 1.5 + rand() * rand() * 7
          const w = cell * (0.7 + rand() * 0.25)
          const d = cell * (0.7 + rand() * 0.25)
          const bld = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blockMats[(rand() * blockMats.length) | 0])
          bld.position.set(x, h / 2, z)
          bld.castShadow = true
          bld.receiveShadow = true
          scene.add(bld)
        }
      }
    }
  }
}

// Small seeded random so the city looks the same on every visit.
function mulberry(a) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildSignals(scene) {
  const signals = []
  const poleMat = new THREE.MeshStandardMaterial({ color: '#44403c' })
  const boxMat = new THREE.MeshStandardMaterial({ color: '#1c1917' })
  const lampGeo = new THREE.SphereGeometry(0.22, 12, 8)

  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const p = nodePos(i, j)
      const sg = { i, j, phase: (i + j) % 2 ? 'Z' : 'X', sub: 'G', t: 1 + Math.random() * 4, lamps: {} }

      // One pole on a corner, with a head for each street.
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 6), poleMat)
      pole.position.set(p.x + HALF + 0.5, 1.6, p.z + HALF + 0.5)
      pole.castShadow = true
      scene.add(pole)
      for (const axis of ['X', 'Z']) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), boxMat)
        const off = axis === 'X' ? new THREE.Vector3(0, 3.0, 0) : new THREE.Vector3(0, 2.35, 0)
        box.position.copy(pole.position).add(off).setY(off.y)
        const lamp = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: COLORS.red }))
        lamp.position.copy(box.position)
        if (axis === 'X') lamp.position.x += 0.3
        else lamp.position.z += 0.3
        scene.add(box, lamp)
        sg.lamps[axis] = lamp
      }
      signals.push(sg)
    }
  }
  return signals
}

function updateSignals(signals, dt) {
  for (const sg of signals) {
    sg.t -= dt
    if (sg.t <= 0) {
      if (sg.sub === 'G') {
        sg.sub = 'Y'
        sg.t = 1.4
      } else if (sg.sub === 'Y') {
        sg.sub = 'R'
        sg.t = 0.8
      } else {
        sg.phase = sg.phase === 'X' ? 'Z' : 'X'
        sg.sub = 'G'
        sg.t = 3.5 + Math.random() * 2.5
      }
    }
    for (const axis of ['X', 'Z']) {
      const state = sg.phase === axis ? sg.sub : 'R'
      sg.lamps[axis].material.color.set(state === 'G' ? COLORS.green : state === 'Y' ? COLORS.amber : COLORS.red)
    }
  }
}

// Cars drive in the right lane from one intersection to the next, wait at the
// stop line for green, then follow a curve through the intersection.
function makeDriver(mesh, from, to, speed) {
  return { mesh, from, to, s: HALF, state: 'drive', speed, v: 0, curve: null, u: 0, next: null }
}

function segInfo(from, to) {
  const A = nodePos(...from)
  const B = nodePos(...to)
  const len = A.distanceTo(B)
  const d = B.clone().sub(A).normalize()
  const right = new THREE.Vector3(-d.z, 0, d.x)
  return { A, B, len, d, right, axis: Math.abs(d.x) > 0.5 ? 'X' : 'Z' }
}

const lanePoint = (info, s) => info.A.clone().addScaledVector(info.d, s).addScaledVector(info.right, LANE)

function stepDriver(car, all, signals, dt) {
  const info = segInfo(car.from, car.to)

  if (car.state === 'drive') {
    const stopS = info.len - HALF - 0.4
    let limit = stopS
    for (const o of all) {
      if (o === car || o.state !== 'drive') continue
      if (o.from + '' === car.from + '' && o.to + '' === car.to + '' && o.s > car.s) limit = Math.min(limit, o.s - 4.6)
    }
    const target = Math.max(0, Math.min(car.speed, (limit - car.s) * 2))
    car.v += (target - car.v) * Math.min(1, dt * 3)
    car.s = Math.min(car.s + car.v * dt, stopS)

    if (stopS - car.s < 0.05) {
      if (!car.next) {
        const options = neighbors(...car.to).filter(([a, b]) => a !== car.from[0] || b !== car.from[1])
        car.next = options[(Math.random() * options.length) | 0]
      }
      const sg = signals.find((g) => g.i === car.to[0] && g.j === car.to[1])
      const nextInfo = segInfo(car.to, car.next)
      const clear = !all.some(
        (o) => o !== car && ((o.state === 'drive' && o.from + '' === car.to + '' && o.to + '' === car.next + '' && o.s < HALF + 4) || (o.state === 'turn' && o.to + '' === car.next + ''))
      )
      if (sg.phase === info.axis && sg.sub === 'G' && clear) {
        const p0 = lanePoint(info, stopS)
        const p2 = lanePoint(nextInfo, HALF + 0.4)
        const straight = nextInfo.axis === info.axis
        const p1 = straight ? p0.clone().add(p2).multiplyScalar(0.5) : p0.clone().addScaledVector(info.d, p2.clone().sub(p0).dot(info.d))
        car.curve = new THREE.QuadraticBezierCurve3(p0, p1, p2)
        car.curveLen = car.curve.getLength()
        car.state = 'turn'
        car.u = 0
        car.from = car.to
        car.to = car.next
        car.next = null
      }
    }
    car.mesh.position.copy(lanePoint(info, car.s))
    car.mesh.rotation.y = Math.atan2(info.d.x, info.d.z)
  } else {
    car.v += (car.speed * 0.75 - car.v) * Math.min(1, dt * 3)
    car.u = Math.min(1, car.u + (car.v * dt) / car.curveLen)
    car.mesh.position.copy(car.curve.getPoint(car.u))
    const tan = car.curve.getTangent(car.u)
    car.mesh.rotation.y = Math.atan2(tan.x, tan.z)
    if (car.u >= 1) {
      car.state = 'drive'
      car.s = HALF + 0.4
    }
  }

  for (const w of car.mesh.userData.wheels) w.rotation.x += (car.v * dt) / 0.38
}

export function createCity(container, { reduceMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace
  container.appendChild(renderer.domElement)
  renderer.domElement.style.display = 'block'

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight('#fffbeb', '#e7e5e4', 1.6))
  const sun = new THREE.DirectionalLight('#fff7ed', 2.2)
  sun.position.set(18, 30, 10)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 90 })
  sun.shadow.bias = -0.0005
  scene.add(sun)

  buildCity(scene)
  const signals = buildSignals(scene)

  const hero = makeDriver(makeCar('#d97706'), [0, 1], [1, 1], 7)
  const drivers = [hero]
  const starts = [
    [[2, 0], [1, 0]],
    [[0, 2], [0, 1]],
    [[2, 2], [2, 1]],
    [[1, 2], [2, 2]],
    [[0, 0], [1, 0]],
  ]
  starts.forEach(([from, to], k) => drivers.push(makeDriver(makeCar(NPC_COLORS[k]), from, to, 5.5 + Math.random() * 1.5)))
  drivers.forEach((d) => scene.add(d.mesh))

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
  const target = new THREE.Vector3()
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

  const resize = () => {
    const w = container.clientWidth
    const h = container.clientHeight
    renderer.setSize(w, h)
    const viewH = w < 500 ? 26 : 20
    const aspect = w / h
    Object.assign(camera, { left: (-viewH * aspect) / 2, right: (viewH * aspect) / 2, top: viewH / 2, bottom: -viewH / 2 })
    camera.updateProjectionMatrix()
  }

  const placeCamera = () => {
    const az = Math.PI / 4 + pointer.x * 0.35
    const el = 0.82 + pointer.y * 0.1
    const r = 40
    camera.position.set(target.x + r * Math.cos(el) * Math.sin(az), r * Math.sin(el), target.z + r * Math.cos(el) * Math.cos(az))
    camera.lookAt(target)
  }

  const onPointer = (e) => {
    const rect = container.getBoundingClientRect()
    pointer.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    pointer.ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2
  }
  const onLeave = () => {
    pointer.tx = 0
    pointer.ty = 0
  }
  container.addEventListener('pointermove', onPointer)
  container.addEventListener('pointerleave', onLeave)

  // Warm up so traffic is already spread out on first paint.
  for (let i = 0; i < 240; i++) {
    updateSignals(signals, 1 / 30)
    drivers.forEach((d) => stepDriver(d, drivers, signals, 1 / 30))
  }
  target.copy(hero.mesh.position).multiplyScalar(0.55)

  resize()
  placeCamera()
  renderer.render(scene, camera)

  let raf = 0
  let last = performance.now()
  let visible = true
  const loop = (now) => {
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!visible || document.hidden) return
    updateSignals(signals, dt)
    drivers.forEach((d) => stepDriver(d, drivers, signals, dt))
    target.lerp(hero.mesh.position.clone().multiplyScalar(0.55), Math.min(1, dt * 1.5))
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3)
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3)
    placeCamera()
    renderer.render(scene, camera)
  }
  if (!reduceMotion) raf = requestAnimationFrame(loop)

  const ro = new ResizeObserver(() => {
    resize()
    renderer.render(scene, camera)
  })
  ro.observe(container)
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
  io.observe(container)

  return () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    io.disconnect()
    container.removeEventListener('pointermove', onPointer)
    container.removeEventListener('pointerleave', onLeave)
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) o.material.dispose()
    })
    renderer.dispose()
    renderer.domElement.remove()
  }
}
