"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { Line2 } from "three/addons/lines/Line2.js"
import { LineGeometry } from "three/addons/lines/LineGeometry.js"
import { LineMaterial } from "three/addons/lines/LineMaterial.js"
import { Button } from "@/components/ui/button"
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control"
import { buildTrackGeometry } from "@/components/line/track-mesh"
import type { Track } from "@/lib/blocks"
import type { LinePoint, Surface, SurfaceRun } from "@/lib/line"

const SURFACES: Record<Surface, [label: string, color: string]> = {
  asphalt: ["Asphalt", "#64748b"],
  bump: ["Sausage", "#a855f7"],
  dirt: ["Dirt", "#b8692e"],
  grass: ["Grass", "#22c55e"],
  ice: ["Ice", "#0ea5e9"],
  plastic: ["Plastic", "#eab308"],
  wood: ["Wood", "#6b3410"],
  metal: ["Black platform", "#4f46e5"],
  sand: ["Sand", "#c9a45c"],
  snow: ["Snow", "#93c5fd"],
  other: ["Other", "#ec4899"],
  air: ["In the air", "#fda4af"],
}

type Mode = "surface" | "speed"

// Roads are a softer shade of their surface, so the line stands out on them
function shadeRoad(material: THREE.MeshLambertMaterial, dark: boolean) {
  material.color.setScalar(dark ? 0.16 : 0.5)
  material.emissive.setScalar(dark ? 0 : 0.22)
}

// Slow to fast, the way the line is coloured
const SPEED_COLORS = [240, 180, 120, 60, 0].map((h) => `hsl(${h} 90% 48%)`)

// A canvas, because browsers that force a dark page recolour the rest but not the line
function Swatch({
  colors,
  className,
}: {
  colors: string[]
  className: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const key = colors.join("|")
  useEffect(() => {
    const context = ref.current?.getContext("2d")
    if (!context) return
    const { width, height } = context.canvas
    const stops = key.split("|")
    const gradient = context.createLinearGradient(0, 0, width, 0)
    stops.forEach((color, i) =>
      gradient.addColorStop(i / Math.max(stops.length - 1, 1), color)
    )
    context.fillStyle = gradient
    context.fillRect(0, 0, width, height)
  }, [key])
  return (
    <canvas
      ref={ref}
      width={160}
      height={16}
      aria-hidden="true"
      className={className}
    />
  )
}

export function LineViewer({
  points,
  surfaces,
  track,
}: {
  points: LinePoint[]
  surfaces?: SurfaceRun[]
  track?: Track
}) {
  const [showBlocks, setShowBlocks] = useState(true)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const roadRef = useRef<THREE.MeshLambertMaterial | null>(null)
  const outlineRef = useRef<THREE.LineBasicMaterial | null>(null)
  const [chosen, setChosen] = useState<Mode>("surface")
  const mode = surfaces ? chosen : "speed"
  const geometryRef = useRef<LineGeometry | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const messageRef = useRef<HTMLParagraphElement>(null)
  const resetRef = useRef<() => void>(() => {})
  const maxSpeed = points.reduce((max, point) => Math.max(max, point[3]), 0)

  useEffect(() => {
    const host = hostRef.current
    const message = messageRef.current
    if (!host || !message) return
    message.hidden = true
    if (points.length < 2) {
      message.textContent = "No driving line available."
      message.hidden = false
      return
    }
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      message.textContent =
        "This viewer needs WebGL to display the driving line."
      message.hidden = false
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0, 0)
    renderer.domElement.style.touchAction = "none"
    renderer.domElement.setAttribute(
      "aria-label",
      "Interactive 3D driving line"
    )
    host.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    sceneRef.current = scene
    scene.add(new THREE.HemisphereLight(0xffffff, 0x64748b, 2))
    const sunlight = new THREE.DirectionalLight(0xffffff, 2)
    sunlight.position.set(1, 3, 2)
    scene.add(sunlight)
    const vectors = points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    const bounds = new THREE.Box3().setFromPoints(vectors)
    const center = bounds.getCenter(new THREE.Vector3())
    const radius = Math.max(bounds.getSize(new THREE.Vector3()).length() / 2, 1)
    const groundY = bounds.min.y - radius * 0.035
    const camera = new THREE.PerspectiveCamera(
      42,
      1,
      radius / 1000,
      radius * 100
    )
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.maxPolarAngle = Math.PI / 2 - 0.02
    controls.minDistance = radius * 0.08
    controls.maxDistance = radius * 30
    const geometry = new LineGeometry()
    geometry.setPositions(vectors.flatMap((v) => v.toArray()))
    geometryRef.current = geometry
    const material = new LineMaterial({ linewidth: 4, vertexColors: true })
    scene.add(new Line2(geometry, material))
    const shadowGeometry = new THREE.BufferGeometry().setFromPoints(
      vectors.map((v) => new THREE.Vector3(v.x, groundY, v.z))
    )
    const shadowMaterial = new THREE.LineBasicMaterial({
      transparent: true,
      opacity: 0.2,
    })
    scene.add(new THREE.Line(shadowGeometry, shadowMaterial))
    const drops: THREE.Vector3[] = []
    for (
      let i = 0;
      i < vectors.length;
      i += Math.max(1, Math.ceil(vectors.length / 28))
    ) {
      drops.push(
        vectors[i],
        new THREE.Vector3(vectors[i].x, groundY, vectors[i].z)
      )
    }
    const dropGeometry = new THREE.BufferGeometry().setFromPoints(drops)
    const dropMaterial = new THREE.LineBasicMaterial({
      transparent: true,
      opacity: 0.13,
    })
    scene.add(new THREE.LineSegments(dropGeometry, dropMaterial))
    const markerGeometry = new THREE.SphereGeometry(radius * 0.012, 12, 8)
    const markerMaterial = new THREE.MeshBasicMaterial({ depthTest: false })
    const marker = new THREE.Mesh(markerGeometry, markerMaterial)
    marker.renderOrder = 2
    marker.position.copy(vectors[0])
    scene.add(marker)
    const labels = ["Start", "Finish"].map((text, index) => {
      const element = document.createElement("span")
      element.textContent = text
      element.className =
        "pointer-events-none absolute rounded border border-border bg-background/90 px-1.5 py-0.5 text-[10px] font-medium text-foreground"
      host.appendChild(element)
      return { element, position: vectors[index ? vectors.length - 1 : 0] }
    })
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let frame = 0
    let elapsed = 0
    let previous = 0
    let disposed = false
    const projected = new THREE.Vector3()
    const render = (now: number) => {
      if (disposed || document.hidden) return
      if (previous && !motion.matches) elapsed += now - previous
      previous = now
      controls.update()
      // Panning must not put the camera beneath the height reference.
      const lift = Math.max(0, groundY + radius * 0.01 - camera.position.y)
      camera.position.y += lift
      controls.target.y += lift
      if (!motion.matches) {
        const sample = (elapsed / 50) % (vectors.length - 1)
        const index = Math.floor(sample)
        marker.position.lerpVectors(
          vectors[index],
          vectors[index + 1],
          sample - index
        )
      }
      renderer.render(scene, camera)
      for (const { element, position } of labels) {
        projected.copy(position).project(camera)
        element.hidden =
          projected.z < -1 ||
          projected.z > 1 ||
          Math.abs(projected.x) > 1 ||
          Math.abs(projected.y) > 1
        element.style.left = `${((projected.x + 1) * host.clientWidth) / 2}px`
        element.style.top = `${((1 - projected.y) * host.clientHeight) / 2}px`
        element.style.transform = "translate(-50%, -130%)"
      }
      frame = requestAnimationFrame(render)
    }
    const reset = () => {
      controls.target.copy(center)
      const halfFov = THREE.MathUtils.degToRad(camera.fov / 2)
      const angle = Math.min(
        halfFov,
        Math.atan(Math.tan(halfFov) * camera.aspect)
      )
      const distance = (radius / Math.sin(angle)) * 1.18
      controls.maxDistance = Math.max(radius * 30, distance * 2)
      camera.position
        .copy(center)
        .addScaledVector(new THREE.Vector3(1, 1.35, 1).normalize(), distance)
      controls.update()
    }
    resetRef.current = reset
    const resize = () => {
      const width = Math.max(host.clientWidth, 1)
      const height = Math.max(host.clientHeight, 1)
      renderer.setSize(width, height)
      material.resolution.set(width, height)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      reset()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()
    const theme = () => {
      const dark = document.documentElement.classList.contains("dark")
      shadowMaterial.color.set(dark ? "#cbd5e1" : "#334155")
      dropMaterial.color.copy(shadowMaterial.color)
      markerMaterial.color.set(dark ? "#ffffff" : "#111827")
      if (roadRef.current) shadeRoad(roadRef.current, dark)
      outlineRef.current?.color.set(dark ? "#94a3b8" : "#475569")
    }
    const themeObserver = new MutationObserver(theme)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    theme()
    const visibility = () => {
      cancelAnimationFrame(frame)
      previous = 0
      if (!document.hidden) frame = requestAnimationFrame(render)
    }
    document.addEventListener("visibilitychange", visibility)
    frame = requestAnimationFrame(render)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      resetRef.current = () => {}
      geometryRef.current = null
      sceneRef.current = null
      document.removeEventListener("visibilitychange", visibility)
      observer.disconnect()
      themeObserver.disconnect()
      controls.dispose()
      for (const resource of [
        geometry,
        material,
        shadowGeometry,
        shadowMaterial,
        dropGeometry,
        dropMaterial,
        markerGeometry,
        markerMaterial,
      ])
        resource.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      labels.forEach(({ element }) => element.remove())
    }
  }, [points])

  // Hints can arrive after the line without disturbing the current camera.
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || !track || !showBlocks) return
    const { surface, outline } = buildTrackGeometry(
      track,
      points,
      (surfaces ?? []).flatMap(([name, count]) =>
        Array(count).fill(name === "air" ? null : SURFACES[name][1])
      )
    )
    const dark = document.documentElement.classList.contains("dark")
    const material = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })
    shadeRoad(material, dark)
    const borderMaterial = new THREE.LineBasicMaterial({
      color: dark ? "#94a3b8" : "#475569",
    })
    roadRef.current = material
    outlineRef.current = borderMaterial
    const mesh = new THREE.Mesh(surface, material)
    const borders = new THREE.LineSegments(outline, borderMaterial)
    scene.add(mesh, borders)
    return () => {
      scene.remove(mesh, borders)
      roadRef.current = null
      outlineRef.current = null
      surface.dispose()
      outline.dispose()
      material.dispose()
      borderMaterial.dispose()
    }
  }, [points, surfaces, track, showBlocks])

  // Separate from the scene, so switching keeps the camera where it is
  useEffect(() => {
    const color = new THREE.Color()
    const colors =
      mode === "surface" && surfaces
        ? surfaces.flatMap(([surface, count]) =>
            Array(count).fill(color.set(SURFACES[surface][1]).toArray()).flat()
          )
        : points.flatMap((p) =>
            color
              .setHSL(
                ((1 - Math.min(1, Math.max(0, p[3] / (maxSpeed || 1)))) * 2) /
                  3,
                0.9,
                0.48,
                THREE.SRGBColorSpace
              )
              .toArray()
          )
    geometryRef.current?.setColors(colors)
  }, [points, maxSpeed, mode, surfaces])

  return (
    <div
      role="region"
      aria-label="3D driving line viewer"
      className="relative h-[clamp(240px,42svh,360px)] overflow-hidden rounded-xl border border-border bg-background sm:h-[clamp(300px,48svh,460px)]"
    >
      <div ref={hostRef} className="absolute inset-0" />
      <p
        ref={messageRef}
        hidden
        className="absolute top-1/2 right-0 left-0 -translate-y-1/2 p-8 text-center text-sm text-muted-foreground"
      />
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
        <Button variant="outline" size="sm" onClick={() => resetRef.current()}>
          Reset view
        </Button>
        {track && (
          <Button
            variant="outline"
            size="sm"
            aria-pressed={showBlocks}
            className="not-aria-pressed:text-muted-foreground aria-pressed:border-primary/40 aria-pressed:bg-muted"
            onClick={() => setShowBlocks((value) => !value)}
          >
            Blocks
          </Button>
        )}
      </div>
      {surfaces && (
        <SegmentedControl
          aria-label="Colour the line by"
          className="absolute top-3 left-3"
          value={mode}
          onValueChange={(value) => {
            if (value) setChosen(value as Mode)
          }}
        >
          {(["surface", "speed"] as const).map((value) => (
            <SegmentedControlItem
              key={value}
              value={value}
              className="h-6 px-2 text-xs capitalize"
            >
              {value}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      )}
      {mode === "surface" && surfaces ? (
        // Leaves room for the thumbnail in the other corner
        <ul
          aria-label="Surfaces"
          className="pointer-events-none absolute bottom-3 left-3 flex max-w-[calc(100%-8rem)] flex-wrap gap-x-2.5 gap-y-0.5 rounded-md border border-border bg-background/90 px-2.5 py-1.5 text-xs text-muted-foreground sm:max-w-[calc(100%-12rem)]"
        >
          {[...new Set(surfaces.map(([surface]) => surface))].map((surface) => (
            <li key={surface} className="flex items-center gap-1.5">
              <Swatch
                colors={[SURFACES[surface][1]]}
                className="size-2 rounded-full"
              />
              {SURFACES[surface][0]}
            </li>
          ))}
        </ul>
      ) : (
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-md border border-border bg-background/90 px-2.5 py-1.5 text-xs text-muted-foreground">
          <span>slow</span>
          <Swatch colors={SPEED_COLORS} className="h-1.5 w-20 rounded-full" />
          <span>{Math.round(maxSpeed)} km/h</span>
        </div>
      )}
    </div>
  )
}
