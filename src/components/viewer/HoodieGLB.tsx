import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { useDesignStore } from '../../store/designStore'

const MODEL_URL = '/models/men/hoodie/scene.gltf'

// Logo projection uses its own original-GLB coordinate range. It is deliberately
// independent from the front/back artwork UV mapping below.
const LOGO_CANVAS_SIZE = 2048
const LOGO_X_MIN = -32
const LOGO_X_MAX = 32
const LOGO_Y_MIN = 110
const LOGO_Y_MAX = 172

function drawLogoImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.min(width / image.width, height / image.height)
  const drawWidth = image.width * scale
  const drawHeight = image.height * scale
  const canvasX = ((x - LOGO_X_MIN) / (LOGO_X_MAX - LOGO_X_MIN)) * LOGO_CANVAS_SIZE
  const canvasY = ((LOGO_Y_MAX - y) / (LOGO_Y_MAX - LOGO_Y_MIN)) * LOGO_CANVAS_SIZE
  const pixelWidth = (drawWidth / (LOGO_X_MAX - LOGO_X_MIN)) * LOGO_CANVAS_SIZE
  const pixelHeight = (drawHeight / (LOGO_Y_MAX - LOGO_Y_MIN)) * LOGO_CANVAS_SIZE

  context.drawImage(
    image,
    canvasX - pixelWidth / 2,
    canvasY - pixelHeight / 2,
    pixelWidth,
    pixelHeight,
  )
}

const PART = {
  front: 0,
  back: 1,
  hood: 2,
  sleeve: 3,
  cuff: 4,
  pocket: 5,
} as const

type HoodiePart = keyof typeof PART

interface HoodieColors {
  front: string
  back: string
  hood: string
  sleeve: string
  cuff: string
  pocket: string
}

type HoodiePattern = 'solid' | 'custom' | 'color-block'

interface ComponentInfo {
  vertices: number[]
  min: THREE.Vector3
  max: THREE.Vector3
  center: THREE.Vector3
  part: HoodiePart | null
}

interface MeshData {
  mesh: THREE.Mesh
  index: number
  components: ComponentInfo[]
  /** one part id per vertex, filled in during classification */
  vertexParts: Float32Array
}

/**
 * What is in this GLB (measured from the file):
 *
 *  - mesh 0: 8 clean shells (2 hood halves, pocket, left sleeve,
 *            2 cuffs, 2 waistband pieces).
 *  - mesh 1: OUTER cloth layer of torso + sleeves (normals point out),
 *            plus hundreds of tiny stitch fragments.
 *  - mesh 2: INNER cloth layer of torso + right sleeve (normals point
 *            IN), plus ~1200 stitch fragments. About 0.4 units inside mesh 1.
 *  - mesh 3: extra right-sleeve layer + stitch fragments.
 *
 * Rules used here:
 *  1. Big shells are classified by position (front / back / sleeve ...).
 *  2. Stitch fragments take the part of the nearest big-shell vertex,
 *     searched across ALL meshes (this removes the sleeve speckles).
 *  3. Outer torso panels are never overwritten by hood classification,
 *     preventing hood colour from leaking onto visible shoulders.
 *  4. Only inward-facing back-layer vertices close to the hood shell
 *     receive hood colour for the visible hood lining.
 */

const MAIN_MIN_VERTICES = 2500
const GRID_CELL = 2

// Hood-lining proximity in model units, before the 8-unit rescale.
const INNER_LINING_MIN_Y = 132
const INNER_LINING_HALF_WIDTH = 25
const INNER_LINING_RADIUS = 5

/* ------------------------------------------------------------------ */
/* Connected components                                                */
/* ------------------------------------------------------------------ */

function buildComponents(
  geometry: THREE.BufferGeometry,
): ComponentInfo[] {
  const position = geometry.attributes.position
  const index = geometry.index
  const vertexCount = position.count

  const parent = new Int32Array(vertexCount)
  for (let i = 0; i < vertexCount; i++) parent[i] = i

  function find(value: number): number {
    let root = value
    while (parent[root] !== root) root = parent[root]
    while (parent[value] !== value) {
      const next = parent[value]
      parent[value] = root
      value = next
    }
    return root
  }

  function union(a: number, b: number) {
    const rootA = find(a)
    const rootB = find(b)
    if (rootA !== rootB) parent[rootB] = rootA
  }

  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i)
      const b = index.getX(i + 1)
      const c = index.getX(i + 2)
      union(a, b)
      union(b, c)
    }
  } else {
    for (let i = 0; i < vertexCount; i += 3) {
      union(i, i + 1)
      union(i + 1, i + 2)
    }
  }

  const groups = new Map<number, number[]>()
  for (let i = 0; i < vertexCount; i++) {
    const root = find(i)
    const group = groups.get(root)
    if (group) group.push(i)
    else groups.set(root, [i])
  }

  const components: ComponentInfo[] = []
  const point = new THREE.Vector3()

  groups.forEach((vertices) => {
    const min = new THREE.Vector3(Infinity, Infinity, Infinity)
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity)

    for (const vertex of vertices) {
      point.fromBufferAttribute(position, vertex)
      min.min(point)
      max.max(point)
    }

    components.push({
      vertices,
      min,
      max,
      center: min.clone().add(max).multiplyScalar(0.5),
      part: null,
    })
  })

  return components
}

/* ------------------------------------------------------------------ */
/* Classification of the big shells                                    */
/* ------------------------------------------------------------------ */

function classifyMainComponent(
  component: ComponentInfo,
  meshIndex: number,
): HoodiePart {
  const { min, max, center } = component
  const absX = Math.abs(center.x)
  const width = max.x - min.x

  if (meshIndex === 0) {
    if (min.y > 145) return 'hood'

    if (
      min.x > -22 &&
      max.x < 22 &&
      min.y > 98 &&
      max.y < 130 &&
      min.z > 8
    ) {
      return 'pocket'
    }

    if (absX > 48 && width < 20) return 'cuff'
    if (absX > 25 && width > 20) return 'sleeve'

    return center.z >= 0 ? 'front' : 'back'
  }

  if (meshIndex === 1 || meshIndex === 2) {
    if (absX > 25) return 'sleeve'
    return center.z >= 0 ? 'front' : 'back'
  }

  if (meshIndex === 3) return 'sleeve'

  return center.z >= 0 ? 'front' : 'back'
}

/* ------------------------------------------------------------------ */
/* Spatial hash                                                        */
/* ------------------------------------------------------------------ */

class PointGrid {
  private cells = new Map<number, number[]>()
  private xs: number[] = []
  private ys: number[] = []
  private zs: number[] = []
  private ids: number[] = []

  private static key(ix: number, iy: number, iz: number) {
    return ((ix + 512) * 1024 + (iy + 512)) * 1024 + (iz + 512)
  }

  add(x: number, y: number, z: number, partId: number) {
    const slot = this.xs.length
    this.xs.push(x)
    this.ys.push(y)
    this.zs.push(z)
    this.ids.push(partId)

    const k = PointGrid.key(
      Math.floor(x / GRID_CELL),
      Math.floor(y / GRID_CELL),
      Math.floor(z / GRID_CELL),
    )
    const cell = this.cells.get(k)
    if (cell) cell.push(slot)
    else this.cells.set(k, [slot])
  }

  /** Part id of the nearest stored point, or -1 if none within maxRing. */
  nearest(x: number, y: number, z: number, maxRing = 8): number {
    const cx = Math.floor(x / GRID_CELL)
    const cy = Math.floor(y / GRID_CELL)
    const cz = Math.floor(z / GRID_CELL)

    let bestId = -1
    let bestDist = Infinity
    let foundRing = -1

    for (let r = 0; r <= maxRing; r++) {
      if (foundRing >= 0 && r > foundRing + 1) break

      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dz = -r; dz <= r; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) {
              continue
            }

            const cell = this.cells.get(
              PointGrid.key(cx + dx, cy + dy, cz + dz),
            )
            if (!cell) continue

            for (const slot of cell) {
              const ex = this.xs[slot] - x
              const ey = this.ys[slot] - y
              const ez = this.zs[slot] - z
              const d = ex * ex + ey * ey + ez * ez

              if (d < bestDist) {
                bestDist = d
                bestId = this.ids[slot]
                if (foundRing < 0) foundRing = r
              }
            }
          }
        }
      }
    }

    return bestId
  }

  /** True if any stored point lies within `radius` of (x, y, z). */
  anyWithin(x: number, y: number, z: number, radius: number): boolean {
    const r2 = radius * radius
    const x0 = Math.floor((x - radius) / GRID_CELL)
    const x1 = Math.floor((x + radius) / GRID_CELL)
    const y0 = Math.floor((y - radius) / GRID_CELL)
    const y1 = Math.floor((y + radius) / GRID_CELL)
    const z0 = Math.floor((z - radius) / GRID_CELL)
    const z1 = Math.floor((z + radius) / GRID_CELL)

    for (let ix = x0; ix <= x1; ix++) {
      for (let iy = y0; iy <= y1; iy++) {
        for (let iz = z0; iz <= z1; iz++) {
          const cell = this.cells.get(PointGrid.key(ix, iy, iz))
          if (!cell) continue

          for (const slot of cell) {
            const ex = this.xs[slot] - x
            const ey = this.ys[slot] - y
            const ez = this.zs[slot] - z
            if (ex * ex + ey * ey + ez * ez <= r2) return true
          }
        }
      }
    }

    return false
  }
}

/**
 * Mesh 1 is the outer cloth layer (normals point away from the body),
 * mesh 2 is the inner layer (normals point into the body). Detect that
 * per mesh instead of hard-coding it: sample torso shells below the
 * neck and see which way their normals face relative to the body axis.
 */
function detectOutwardSigns(meshes: MeshData[]): number[] {
  const box = new THREE.Box3()

  meshes.forEach((data) => {
    data.components.forEach((component) => {
      if (
        (component.part === 'front' || component.part === 'back') &&
        component.vertices.length >= MAIN_MIN_VERTICES
      ) {
        box.expandByPoint(component.min)
        box.expandByPoint(component.max)
      }
    })
  })

  const cx = (box.min.x + box.max.x) / 2
  const cz = (box.min.z + box.max.z) / 2

  return meshes.map((data) => {
    const position = data.mesh.geometry.attributes.position
    const normal = data.mesh.geometry.attributes.normal

    let outward = 0
    let total = 0

    data.components.forEach((component) => {
      if (
        (component.part !== 'front' && component.part !== 'back') ||
        component.vertices.length < MAIN_MIN_VERTICES
      ) {
        return
      }

      for (const vertex of component.vertices) {
        if (position.getY(vertex) >= 145) continue

        const dot =
          normal.getX(vertex) * (position.getX(vertex) - cx) +
          normal.getZ(vertex) * (position.getZ(vertex) - cz)

        total++
        if (dot > 0) outward++
      }
    })

    if (total < 50) return 1
    return outward / total >= 0.5 ? 1 : -1
  })
}

/* ------------------------------------------------------------------ */
/* Whole-garment classification                                        */
/* ------------------------------------------------------------------ */

function classifyGarment(meshes: MeshData[]) {
  const partNames = Object.keys(PART) as HoodiePart[]
  const point = new THREE.Vector3()

  // 1. Classify every big shell in every mesh, and label its vertices.
  meshes.forEach((data) => {
    data.components.forEach((component) => {
      if (component.vertices.length < MAIN_MIN_VERTICES) return

      component.part = classifyMainComponent(component, data.index)
      const partId = PART[component.part]

      component.vertices.forEach((vertex) => {
        data.vertexParts[vertex] = partId
      })
    })
  })

  // 2. Hood index + layer orientation.
  const hoodGrid = new PointGrid()

  meshes.forEach((data) => {
    const position = data.mesh.geometry.attributes.position

    data.components.forEach((component) => {
      if (component.part !== 'hood') return

      component.vertices.forEach((vertex) => {
        point.fromBufferAttribute(position, vertex)
        hoodGrid.add(point.x, point.y, point.z, PART.hood)
      })
    })
  })

  const outwardSigns = detectOutwardSigns(meshes)

  // 3. Keep the outer front/back torso panels in their own body colours.
  //    Hood colour must not overwrite visible shoulder or chest surfaces.

  // 4. Colour only the inward-facing back-layer surface physically close
  //    to the hood shell. This captures the lining visible through the
  //    hood opening without recolouring the outer back panel.
  meshes.forEach((data) => {
    if (outwardSigns[data.index] >= 0) return

    const position = data.mesh.geometry.attributes.position

    data.components.forEach((component) => {
      if (
        component.vertices.length < MAIN_MIN_VERTICES ||
        component.part !== 'back'
      ) {
        return
      }

      for (const vertex of component.vertices) {
        const x = position.getX(vertex)
        const y = position.getY(vertex)
        const z = position.getZ(vertex)

        if (y < INNER_LINING_MIN_Y) continue
        if (Math.abs(x) > INNER_LINING_HALF_WIDTH) continue

        if (hoodGrid.anyWithin(x, y, z, INNER_LINING_RADIUS)) {
          data.vertexParts[vertex] = PART.hood
        }
      }
    })
  })

  // 5. Index every big-shell vertex with its FINAL part.
  const grid = new PointGrid()

  meshes.forEach((data) => {
    const position = data.mesh.geometry.attributes.position

    data.components.forEach((component) => {
      if (component.vertices.length < MAIN_MIN_VERTICES) return

      component.vertices.forEach((vertex) => {
        point.fromBufferAttribute(position, vertex)
        grid.add(point.x, point.y, point.z, data.vertexParts[vertex])
      })
    })
  })

  // 6. Stitch fragments take the part of the surface they lie on
  //    (majority vote over a sample of their vertices).
  meshes.forEach((data) => {
    const position = data.mesh.geometry.attributes.position

    data.components.forEach((component) => {
      if (component.vertices.length >= MAIN_MIN_VERTICES) return

      const votes = new Array(partNames.length).fill(0)
      const step = Math.max(1, Math.floor(component.vertices.length / 16))

      for (let i = 0; i < component.vertices.length; i += step) {
        point.fromBufferAttribute(position, component.vertices[i])
        const id = grid.nearest(point.x, point.y, point.z)
        if (id >= 0) votes[id]++
      }

      let bestId = -1
      let bestVotes = 0
      votes.forEach((count, id) => {
        if (count > bestVotes) {
          bestVotes = count
          bestId = id
        }
      })

      const partId =
        bestId >= 0
          ? bestId
          : component.center.z >= 0
            ? PART.front
            : PART.back

      component.vertices.forEach((vertex) => {
        data.vertexParts[vertex] = partId
      })
    })
  })
}

/* ------------------------------------------------------------------ */
/* Colours                                                             */
/* ------------------------------------------------------------------ */

function applyHoodieColors(
  model: THREE.Group,
  colors: HoodieColors,
  pattern: HoodiePattern,
  logoTexture: THREE.CanvasTexture,
) {
  // SOLID: one selected body colour is applied to every garment part.
  // CUSTOM: each garment part keeps its own independently selected colour.
  // COLOR BLOCK: upper torso uses Back Body colour; lower torso uses Front Body colour.
  const solidColor = new THREE.Color(colors.front)
  const partColors: THREE.Color[] = []
  partColors[PART.front] = new THREE.Color(colors.front)
  partColors[PART.back] = new THREE.Color(colors.back)
  partColors[PART.hood] = new THREE.Color(colors.hood)
  partColors[PART.sleeve] = new THREE.Color(colors.sleeve)
  partColors[PART.cuff] = new THREE.Color(colors.cuff)
  partColors[PART.pocket] = new THREE.Color(colors.pocket)

  const colorBlockTop = new THREE.Color(colors.back)

  model.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return

    const geometry = mesh.geometry
    const parts = geometry.getAttribute('hoodiePart')
    if (!parts) return

    let colorAttr = geometry.getAttribute(
      'color',
    ) as THREE.BufferAttribute | undefined

    if (!colorAttr || colorAttr.count !== parts.count) {
      colorAttr = new THREE.BufferAttribute(
        new Float32Array(parts.count * 3),
        3,
      )
      geometry.setAttribute('color', colorAttr)
    }

    const array = colorAttr.array as Float32Array
    const positions = geometry.getAttribute('position')

    // Find the torso's vertical range on this mesh. It lets Color Block
    // divide only the front/back body panels, never sleeves or hood.
    let torsoMinY = Infinity
    let torsoMaxY = -Infinity
    if (pattern === 'color-block') {
      for (let i = 0; i < parts.count; i++) {
        const partId = parts.getX(i)
        if (partId !== PART.front && partId !== PART.back) continue
        const y = positions.getY(i)
        torsoMinY = Math.min(torsoMinY, y)
        torsoMaxY = Math.max(torsoMaxY, y)
      }
    }
    const blockThreshold = torsoMinY + (torsoMaxY - torsoMinY) * 0.68

    for (let i = 0; i < parts.count; i++) {
      const partId = parts.getX(i)
      const color = pattern === 'solid'
        ? solidColor
        : partColors[partId]

      // Keep vertex colours on the lower/body colour. The shader applies
      // the upper colour per pixel at the exact horizontal Y threshold,
      // avoiding triangle-interpolation artefacts along the boundary.

      const offset = i * 3
      array[offset] = color.r
      array[offset + 1] = color.g
      array[offset + 2] = color.b
    }

    colorAttr.needsUpdate = true

    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material]

    materials.forEach((material) => {
      if (!(material instanceof THREE.MeshStandardMaterial)) return

      // The file's own base colour is dark grey; it multiplies with
      // vertex colours, so it must be white.
      material.color.set('#ffffff')
      material.vertexColors = true
      material.roughness = 0.9
      material.metalness = 0

      // Apply Color Block at fragment level so its dividing line is straight
      // instead of being interpolated across the hoodie mesh triangles.
      const hoodieUniforms = (material.userData.hoodieColorBlockUniforms ??= {
        enabled: { value: false },
        threshold: { value: 0 },
        topColor: { value: new THREE.Color(colors.back) },
      })
      hoodieUniforms.enabled.value = pattern === 'color-block'
      hoodieUniforms.threshold.value = blockThreshold
      hoodieUniforms.topColor.value.copy(colorBlockTop)

      // Separate front/back image layers and the existing logo layer.
      const hoodieDecalUniforms = (material.userData.hoodieDecalUniforms ??= {
        frontMap: { value: null },
        backMap: { value: null },
        frontEnabled: { value: false },
        backEnabled: { value: false },
        logoMap: { value: logoTexture },
        logoEnabled: { value: false },
      })
      hoodieDecalUniforms.logoMap.value = logoTexture

      material.onBeforeCompile = (shader) => {
        shader.uniforms.hoodieColorBlockEnabled = hoodieUniforms.enabled
        shader.uniforms.hoodieColorBlockThreshold = hoodieUniforms.threshold
        shader.uniforms.hoodieColorBlockTop = hoodieUniforms.topColor
        shader.uniforms.hoodieFrontImage = hoodieDecalUniforms.frontMap
        shader.uniforms.hoodieBackImage = hoodieDecalUniforms.backMap
        shader.uniforms.hoodieFrontImageEnabled = hoodieDecalUniforms.frontEnabled
        shader.uniforms.hoodieBackImageEnabled = hoodieDecalUniforms.backEnabled
        shader.uniforms.hoodieLogoLayer = hoodieDecalUniforms.logoMap
        shader.uniforms.hoodieLogoEnabled = hoodieDecalUniforms.logoEnabled

        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          `#include <common>
attribute float hoodiePart;
varying float vHoodieY;
varying float vHoodieX;
varying float vHoodiePart;`,
        )
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vHoodieY = position.y;
vHoodieX = position.x;
vHoodiePart = hoodiePart;`,
        )
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
uniform bool hoodieColorBlockEnabled;
uniform float hoodieColorBlockThreshold;
uniform vec3 hoodieColorBlockTop;
uniform sampler2D hoodieFrontImage;
uniform sampler2D hoodieBackImage;
uniform bool hoodieFrontImageEnabled;
uniform bool hoodieBackImageEnabled;
uniform sampler2D hoodieLogoLayer;
uniform bool hoodieLogoEnabled;
varying float vHoodieY;
varying float vHoodieX;
varying float vHoodiePart;`,
        )
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
if (hoodieColorBlockEnabled && vHoodieY >= hoodieColorBlockThreshold && (vHoodiePart < 0.5 || (vHoodiePart > 0.5 && vHoodiePart < 1.5))) { diffuseColor.rgb = hoodieColorBlockTop; }
vec2 hoodieImageUv = vec2((vHoodieX + 18.0) / 36.0, (vHoodieY - 128.0) / 22.0);
if (hoodieImageUv.x >= 0.0 && hoodieImageUv.x <= 1.0 && hoodieImageUv.y >= 0.0 && hoodieImageUv.y <= 1.0) {
  if (vHoodiePart < 0.5 && hoodieFrontImageEnabled) {
    vec4 hoodieDecal = texture2D(hoodieFrontImage, hoodieImageUv);
    diffuseColor.rgb = mix(diffuseColor.rgb, hoodieDecal.rgb, hoodieDecal.a);
  } else if (vHoodiePart > 0.5 && vHoodiePart < 1.5 && hoodieBackImageEnabled) {
    vec2 hoodieBackUv = vec2(1.0 - hoodieImageUv.x, hoodieImageUv.y);
    vec4 hoodieDecal = texture2D(hoodieBackImage, hoodieBackUv);
    diffuseColor.rgb = mix(diffuseColor.rgb, hoodieDecal.rgb, hoodieDecal.a);
  }
}

// Independent chest-logo projection. It must stay OUTSIDE the front/back
// artwork UV bounds so logos near the upper chest are not clipped.
vec2 hoodieLogoUv = vec2((vHoodieX + 32.0) / 64.0, (172.0 - vHoodieY) / 62.0);
if (vHoodiePart < 0.5 && hoodieLogoEnabled && hoodieLogoUv.x >= 0.0 && hoodieLogoUv.x <= 1.0 && hoodieLogoUv.y >= 0.0 && hoodieLogoUv.y <= 1.0) {
  vec4 hoodieLogo = texture2D(hoodieLogoLayer, hoodieLogoUv);
  diffuseColor.rgb = mix(diffuseColor.rgb, hoodieLogo.rgb, hoodieLogo.a);
}`,
        )
      }
      material.customProgramCacheKey = () => 'hoodie-color-block-front-back-images-independent-logo-v4'
      material.needsUpdate = true
    })
  })
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function HoodieGLB() {
  const { scene } = useGLTF(MODEL_URL)

  const hoodieBody = useDesignStore((s) => s.colors.hoodieBody)
  const hoodieBack = useDesignStore((s) => s.colors.hoodieBack)
  const hoodieHood = useDesignStore((s) => s.colors.hoodieHood)
  const hoodieSleeve = useDesignStore((s) => s.colors.hoodieSleeve)
  const hoodieCuff = useDesignStore((s) => s.colors.hoodieCuff)
  const hoodiePocket = useDesignStore((s) => s.colors.hoodiePocket)
  const hoodiePattern = useDesignStore(
    (s) => s.hoodiePattern ?? 'solid',
  )
  const hoodieFrontImage = useDesignStore((s) => s.hoodieFrontImage)
  const hoodieBackImage = useDesignStore((s) => s.hoodieBackImage)
  const leftLogo = useDesignStore((s) => s.logo)
  const centerLogo = useDesignStore((s) => s.logoCenter)
  const rightLogo = useDesignStore((s) => s.logoRight)

  const logoLayer = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = LOGO_CANVAS_SIZE
    canvas.height = LOGO_CANVAS_SIZE
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.flipY = false
    return { canvas, texture }
  }, [])

  const model = useMemo(() => {
    const clonedModel = scene.clone(true)
    const meshes: MeshData[] = []

    clonedModel.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return

      const originalMaterials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]

      const clonedMaterials = originalMaterials.map((m) => m.clone())
      mesh.material = Array.isArray(mesh.material)
        ? clonedMaterials
        : clonedMaterials[0]

      // Geometry is cloned so we never mutate the cached GLTF.
      mesh.geometry = mesh.geometry.clone()

      if (!mesh.geometry.attributes.normal) {
        mesh.geometry.computeVertexNormals()
      }

      meshes.push({
        mesh,
        index: meshes.length,
        components: buildComponents(mesh.geometry),
        vertexParts: new Float32Array(
          mesh.geometry.attributes.position.count,
        ),
      })
    })

    // All meshes share one coordinate space in this file
    // (no per-mesh transforms), so positions are comparable.
    classifyGarment(meshes)

    meshes.forEach((data) => {
      data.mesh.geometry.setAttribute(
        'hoodiePart',
        new THREE.BufferAttribute(data.vertexParts, 1),
      )
    })

    clonedModel.updateMatrixWorld(true)

    const box = new THREE.Box3().setFromObject(clonedModel)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())

    if (size.y > 0) {
      const scale = 8 / size.y
      clonedModel.scale.setScalar(scale)
      clonedModel.position.set(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale,
      )
    }

    clonedModel.updateMatrixWorld(true)

    return clonedModel
  }, [scene])

  useEffect(() => {
    applyHoodieColors(model, {
      front: hoodieBody,
      back: hoodieBack,
      hood: hoodieHood,
      sleeve: hoodieSleeve,
      cuff: hoodieCuff,
      pocket: hoodiePocket,
    }, hoodiePattern, logoLayer.texture)
  }, [
    model,
    hoodieBody,
    hoodieBack,
    hoodieHood,
    hoodieSleeve,
    hoodieCuff,
    hoodiePocket,
    hoodiePattern,
    logoLayer.texture,
  ])

  // Draw the three chest logos using original GLB model coordinates.
  useEffect(() => {
    const { canvas, texture } = logoLayer
    const context = canvas.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, canvas.width, canvas.height)

    const sources = [
      { src: leftLogo, x: 12.5, y: 151, width: 9, height: 7 },
      { src: centerLogo, x: 0, y: 147, width: 10, height: 10 },
      { src: rightLogo, x: -12.5, y: 151, width: 9, height: 7 },
    ]
    const images: HTMLImageElement[] = []
    let cancelled = false

    sources.forEach(({ src, x, y, width, height }) => {
      if (!src) return
      const image = new Image()
      images.push(image)
      image.onload = () => {
        if (cancelled) return
        drawLogoImage(context, image, x, y, width, height)
        texture.needsUpdate = true
      }
      image.src = src
    })

    texture.needsUpdate = true
    model.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      materials.forEach((material) => {
        const uniforms = material.userData.hoodieDecalUniforms
        if (uniforms) {
          uniforms.logoMap.value = texture
          uniforms.logoEnabled.value = Boolean(leftLogo || centerLogo || rightLogo)
        }
      })
    })

    return () => {
      cancelled = true
      images.forEach((image) => { image.onload = null })
    }
  }, [model, logoLayer, leftLogo, centerLogo, rightLogo])

  // Load the separate Hoodie front and back images.
  useEffect(() => {
    const loader = new THREE.TextureLoader()
    const loaded: THREE.Texture[] = []

    const updateImage = (
      image: string | null,
      side: 'frontMap' | 'backMap',
    ) => {
      model.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh) return

        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]

        materials.forEach((material) => {
          const uniforms = material.userData.hoodieDecalUniforms

          if (uniforms) {
            uniforms[side].value = null
            uniforms[
              side === 'frontMap' ? 'frontEnabled' : 'backEnabled'
            ].value = false
          }
        })
      })

      if (!image) return

      const texture = loader.load(image, (loadedTexture) => {
        loadedTexture.colorSpace = THREE.SRGBColorSpace
        loadedTexture.needsUpdate = true
      })

      texture.colorSpace = THREE.SRGBColorSpace
      loaded.push(texture)

      model.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh) return

        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]

        materials.forEach((material) => {
          const uniforms = material.userData.hoodieDecalUniforms

          if (uniforms) {
            uniforms[side].value = texture
            uniforms[
              side === 'frontMap' ? 'frontEnabled' : 'backEnabled'
            ].value = true
          }
        })
      })
    }

    updateImage(hoodieFrontImage, 'frontMap')
    updateImage(hoodieBackImage, 'backMap')

    return () => loaded.forEach((texture) => texture.dispose())
  }, [model, hoodieFrontImage, hoodieBackImage])

  useEffect(() => () => logoLayer.texture.dispose(), [logoLayer])

  return <primitive object={model} />
}

useGLTF.preload(MODEL_URL)