'use client'
import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

interface Props { theme?: 'dark' | 'light' }

/* ── Cyber-security palette (kept from the 2D globe — no color change) ── */
const CG1 = '#00FF66'
const CG2 = '#00CC44'
const CY1 = '#FFE620'
const CY2 = '#CC9900'

const R = 2.4 // base sphere radius, world units

/* ── Continent hubs: [lat, lon, spreadDeg, nodeCount, isArid] ── */
const HUBS: [number, number, number, number, boolean][] = [
  [ 45, -100, 18, 38, false], // North America
  [-15,  -60, 14, 30, false], // South America
  [ 50,   12, 10, 26, false], // Europe
  [  2,   20, 20, 34, true ], // Africa
  [ 26,   45,  9, 20, true ], // Middle East
  [ 60,   90, 24, 34, false], // Russia / North Asia
  [ 33,  105, 14, 30, false], // East Asia / China
  [ 20,   78,  9, 22, true ], // India
  [  6,  112,  9, 18, false], // SE Asia
  [-25,  135, 11, 20, true ], // Australia
  [ 36,  138,  5, 10, false], // Japan
]

/* ── Arc connections between hub indices ── */
const ARCS: [number, number][] = [
  [0, 2], [2, 3], [2, 5], [5, 6], [6, 7], [4, 7], [4, 3],
  [0, 1], [1, 3], [9, 8], [8, 6], [6, 10],
]

function latLonToVec3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const lat = THREE.MathUtils.degToRad(latDeg)
  const lon = THREE.MathUtils.degToRad(lonDeg)
  return new THREE.Vector3(
    radius * Math.cos(lat) * Math.sin(lon),
    radius * Math.sin(lat),
    radius * Math.cos(lat) * Math.cos(lon),
  )
}

function buildGridLines(radius: number): THREE.LineSegments {
  const pts: number[] = []

  const SEG = 96
  for (let lat = -60; lat <= 60; lat += 30) {
    for (let i = 0; i < SEG; i++) {
      const lon0 = (i / SEG) * 360 - 180
      const lon1 = ((i + 1) / SEG) * 360 - 180
      const a = latLonToVec3(lat, lon0, radius)
      const b = latLonToVec3(lat, lon1, radius)
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }

  const MSEG = 48
  for (let lon = -150; lon <= 180; lon += 30) {
    for (let i = 0; i < MSEG; i++) {
      const lat0 = (i / MSEG) * 180 - 90
      const lat1 = ((i + 1) / MSEG) * 180 - 90
      const a = latLonToVec3(lat0, lon, radius)
      const b = latLonToVec3(lat1, lon, radius)
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  const mat = new THREE.LineBasicMaterial({ color: CG1, transparent: true, opacity: 0.18 })
  return new THREE.LineSegments(geo, mat)
}

function buildNodeGroups(radius: number, groupCount: number): THREE.Points[] {
  const buckets: { pos: number[]; col: number[] }[] = Array.from({ length: groupCount }, () => ({ pos: [], col: [] }))
  const col = new THREE.Color()
  let idx = 0

  for (const [lat, lon, spread, count, arid] of HUBS) {
    for (let i = 0; i < count; i++) {
      const jLat = lat + (Math.random() - 0.5) * spread * 2
      const jLon = lon + (Math.random() - 0.5) * spread * 2.4
      const p = latLonToVec3(jLat, jLon, radius * 1.012)
      const bucket = buckets[idx % groupCount]
      bucket.pos.push(p.x, p.y, p.z)
      col.set(arid ? (Math.random() > 0.5 ? CY1 : CY2) : (Math.random() > 0.5 ? CG1 : CG2))
      bucket.col.push(col.r, col.g, col.b)
      idx++
    }
  }

  return buckets.map(({ pos, col }) => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const mat = new THREE.PointsMaterial({
      size: 0.045, vertexColors: true, transparent: true, opacity: 0.85,
      sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false,
    })
    return new THREE.Points(geo, mat)
  })
}

interface ArcObj { line: THREE.Line; packet: THREE.Mesh; curve: THREE.QuadraticBezierCurve3; t: number; speed: number }

function buildArcs(radius: number): ArcObj[] {
  const hubPositions = HUBS.map(([lat, lon]) => latLonToVec3(lat, lon, radius * 1.01))

  return ARCS.map(([i, j], idx) => {
    const a = hubPositions[i], b = hubPositions[j]
    const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(radius * 1.35)
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b)
    const points = curve.getPoints(48)
    const geo = new THREE.BufferGeometry().setFromPoints(points)
    const color = idx % 2 === 0 ? CG1 : CY1
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.4 })
    const line = new THREE.Line(geo, mat)

    const packetGeo = new THREE.SphereGeometry(0.035, 8, 8)
    const packetMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 })
    const packet = new THREE.Mesh(packetGeo, packetMat)

    return { line, packet, curve, t: Math.random(), speed: 0.1 + Math.random() * 0.08 }
  })
}

function buildLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 256
  const ctx = c.getContext('2d')!
  ctx.translate(128, 128)

  const ls = 78
  const tx = -ls * 0.52, ty = -ls * 0.92
  const mx = ls * 0.58, my = 0
  const bx = -ls * 0.52, by = ls * 0.92

  ctx.lineCap = 'round'; ctx.lineJoin = 'round'

  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, ls * 1.5)
  glow.addColorStop(0,   'rgba(200,60,255,0.5)')
  glow.addColorStop(0.5, 'rgba(161,0,255,0.2)')
  glow.addColorStop(1,   'rgba(161,0,255,0)')
  ctx.fillStyle = glow
  ctx.beginPath(); ctx.arc(0, 0, ls * 1.5, 0, Math.PI * 2); ctx.fill()

  const grad = ctx.createLinearGradient(tx, ty, bx, by)
  grad.addColorStop(0,   '#f082ff')
  grad.addColorStop(0.5, '#b914ff')
  grad.addColorStop(1,   '#5a00b4')
  ctx.shadowColor = '#A100FF'; ctx.shadowBlur = 24
  ctx.strokeStyle = grad
  ctx.lineWidth = ls * 0.42
  ctx.beginPath()
  ctx.moveTo(tx, ty); ctx.lineTo(mx, my); ctx.lineTo(bx, by)
  ctx.stroke()

  return new THREE.CanvasTexture(c)
}

function LogoSprite() {
  const texture = useMemo(() => buildLogoTexture(), [])
  return (
    <sprite scale={[R * 0.42, R * 0.42, 1]} position={[0, 0, R * 1.02]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  )
}

function GlobeContents() {
  const groupRef = useRef<THREE.Group>(null!)
  const mouseRef = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouseRef.current.x = (e.clientX / window.innerWidth) * 2 - 1
      mouseRef.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  const gridLines  = useMemo(() => buildGridLines(R), [])
  const nodeGroups = useMemo(() => buildNodeGroups(R, 3), [])
  const arcs       = useMemo(() => buildArcs(R), [])

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * ((Math.PI * 2) / 75) // one turn / 75s
    }

    const cam = state.camera
    cam.position.x = THREE.MathUtils.lerp(cam.position.x, mouseRef.current.x * 0.6, 0.04)
    cam.position.y = THREE.MathUtils.lerp(cam.position.y, -mouseRef.current.y * 0.4, 0.04)
    cam.lookAt(0, 0, 0)

    nodeGroups.forEach((pts, i) => {
      const mat = pts.material as THREE.PointsMaterial
      mat.opacity = 0.55 + 0.35 * Math.sin(state.clock.elapsedTime * 0.8 + i * 2.1)
    })

    arcs.forEach((a) => {
      a.t += delta * a.speed
      if (a.t > 1) a.t = 0
      a.packet.position.copy(a.curve.getPoint(a.t))
      const lineMat = a.line.material as THREE.LineBasicMaterial
      lineMat.opacity = 0.2 + 0.35 * (0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 1.4 + a.t * 6))
    })
  })

  return (
    <>
      <ambientLight intensity={0.55} />
      <pointLight position={[6, 4, 8]} intensity={1.1} color="#ffffff" />
      <pointLight position={[-6, -3, -6]} intensity={0.4} color={CG1} />

      <group ref={groupRef}>
        {/* Glass core */}
        <mesh>
          <sphereGeometry args={[R, 64, 64]} />
          <meshStandardMaterial
            color="#001a10" transparent opacity={0.5}
            roughness={0.25} metalness={0.35}
            emissive="#00281a" emissiveIntensity={0.4}
          />
        </mesh>

        {/* Inner atmosphere rim */}
        <mesh>
          <sphereGeometry args={[R * 1.035, 48, 48]} />
          <meshBasicMaterial color={CG1} transparent opacity={0.16} side={THREE.BackSide} blending={THREE.AdditiveBlending} />
        </mesh>

        {/* Outer soft halo */}
        <mesh>
          <sphereGeometry args={[R * 1.18, 32, 32]} />
          <meshBasicMaterial color={CG1} transparent opacity={0.05} side={THREE.BackSide} blending={THREE.AdditiveBlending} />
        </mesh>

        <primitive object={gridLines} />
        {nodeGroups.map((pts, i) => <primitive key={i} object={pts} />)}
        {arcs.map((a, i) => (
          <group key={i}>
            <primitive object={a.line} />
            <primitive object={a.packet} />
          </group>
        ))}
      </group>

      {/* Accenture emblem — static billboard, does not rotate with the globe */}
      <LogoSprite />
    </>
  )
}

export default function HoloGlobe({ theme = 'dark' }: Props) {
  void theme // reserved — globe visual is theme-independent by design
  return (
    <Canvas
      camera={{ position: [0, 0, R * 2.7], fov: 42 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      style={{ background: 'transparent' }}
    >
      <GlobeContents />
    </Canvas>
  )
}
