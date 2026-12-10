import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { useDesignStore } from '../../store/designStore'

const MODEL_URL = '/models/women/sweatshirt/scene.gltf'

const PART = { front: 0, back: 1, sleeve: 2, cuff: 3, hem: 4, neck: 5 } as const

// Default color of the double stripe in the Color Block design.
const STRIPE_COLOR = '#b4d732'

type PartName = keyof typeof PART
type PatternMode = 'solid' | 'custom' | 'color-block'

const PRINT_X_MIN = -0.145
const PRINT_X_MAX = 0.145
const PRINT_Y_MIN = 1.02
const PRINT_Y_MAX = 1.27


interface Component {
  vertices: number[]
  center: THREE.Vector3
}

function findRoot(parent: Int32Array, value: number): number {
  while (parent[value] !== value) {
    parent[value] = parent[parent[value]]
    value = parent[value]
  }
  return value
}

function buildConnectedComponents(geometry: THREE.BufferGeometry): Component[] {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const index = geometry.getIndex()
  const parent = new Int32Array(position.count).map((_, i) => i)

  const join = (a: number, b: number) => {
    const rootA = findRoot(parent, a)
    const rootB = findRoot(parent, b)
    if (rootA !== rootB) parent[rootB] = rootA
  }

  const count = index ? index.count : position.count
  const at = (i: number) => (index ? index.getX(i) : i)

  for (let i = 0; i < count; i += 3) {
    join(at(i), at(i + 1))
    join(at(i + 1), at(i + 2))
  }

  const groups = new Map<number, number[]>()

  for (let i = 0; i < position.count; i++) {
    const root = findRoot(parent, i)
    const vertices = groups.get(root)
    if (vertices) vertices.push(i)
    else groups.set(root, [i])
  }

  const point = new THREE.Vector3()

  return Array.from(groups.values(), (vertices) => {
    const box = new THREE.Box3()
    for (const vertex of vertices) {
      box.expandByPoint(point.fromBufferAttribute(position, vertex))
    }
    return { vertices, center: box.getCenter(new THREE.Vector3()) }
  })
}

// 'front' means the whole body. The shader splits off the back.
function classifyComponent({ center }: Component): PartName {
  const x = Math.abs(center.x)

  if (center.y > 1.29 && x < 0.12) return 'neck'
  if (center.y < 0.9 && x < 0.2) return 'hem'
  if (x > 0.36) return 'cuff'
  if (x > 0.15) return 'sleeve'
  return 'front'
}

function getMaterials(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material]
}

function makeLogoTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.flipY = false

  return { canvas, texture }
}

function createUniforms(logoTexture: THREE.Texture) {
  return {
    frontMap: { value: null as THREE.Texture | null },
    backMap: { value: null as THREE.Texture | null },
    frontEnabled: { value: false },
    backEnabled: { value: false },
    logoMap: { value: logoTexture },
    logoEnabled: { value: false },
    backColor: { value: new THREE.Color() },
    split: { value: false },
    designMap: { value: null as THREE.Texture | null },
    block: { value: false },
    upperColor: { value: new THREE.Color() },
    lowerColor: { value: new THREE.Color() },
    stripeColor: { value: new THREE.Color(STRIPE_COLOR) },
  }
}

type Uniforms = ReturnType<typeof createUniforms>

const VERTEX_HEADER = `#include <common>
attribute float sweatshirtPart;
attribute vec2 sweatshirtUv;
varying vec2 vSwUv;
varying vec3 vSwPosition;
varying float vSwPart;`

const VERTEX_BODY = `#include <begin_vertex>
vSwPosition = position;
vSwPart = sweatshirtPart;
vSwUv = sweatshirtUv;`

const FRAGMENT_HEADER = `#include <common>
uniform sampler2D swFrontMap;
uniform sampler2D swBackMap;
uniform sampler2D swLogoMap;
uniform bool swFrontEnabled;
uniform bool swBackEnabled;
uniform bool swLogoEnabled;
uniform vec3 seamBackColor;
uniform bool seamSplit;
uniform sampler2D swDesignMap;
uniform bool swBlock;
uniform vec3 swUpperColor;
uniform vec3 swLowerColor;
uniform vec3 swStripeColor;
varying vec3 vSwPosition;
varying float vSwPart;
varying vec2 vSwUv;

// Side seam position, traced from the stitching in the normal map.
// a to e are the U values from the hem (a) up to the underarm (e).
float swSeam(float v, float a, float b, float c, float d, float e) {
  float u = mix(a, b, clamp((v - 0.100) / 0.057, 0.0, 1.0));
  u = mix(u, c, clamp((v - 0.157) / 0.057, 0.0, 1.0));
  u = mix(u, d, clamp((v - 0.214) / 0.057, 0.0, 1.0));
  return mix(u, e, clamp((v - 0.271) / 0.114, 0.0, 1.0));
}`

const FRAGMENT_BODY = `#include <color_fragment>

bool isBody = vSwPart < 0.5;
bool underarm = vSwUv.y < 0.39;
float seamLeft = underarm ? swSeam(vSwUv.y, 0.316, 0.305, 0.295, 0.289, 0.286) : 0.27;
float seamRight = underarm ? swSeam(vSwUv.y, 0.694, 0.696, 0.704, 0.710, 0.722) : 0.73;
bool isBack = vSwUv.x < seamLeft || vSwUv.x > seamRight;

if (isBody && isBack && seamSplit) diffuseColor.rgb = seamBackColor;

// Color Block: recolor the areas of the model's original design texture.
if (swBlock && (isBody || (vSwPart > 1.5 && vSwPart < 2.5))) {
  vec3 design = texture2D(swDesignMap, vSwUv).rgb;
  vec3 blockColor = mix(swLowerColor, swUpperColor, smoothstep(0.06, 0.12, design.r));
  float stripe = smoothstep(0.1, 0.3, design.g - design.b);
  diffuseColor.rgb = mix(blockColor, swStripeColor, stripe);
}

vec2 printUv = vec2(
  (vSwPosition.x - (${PRINT_X_MIN.toFixed(3)})) / ${(PRINT_X_MAX - PRINT_X_MIN).toFixed(3)},
  (vSwPosition.y - ${PRINT_Y_MIN.toFixed(3)}) / ${(PRINT_Y_MAX - PRINT_Y_MIN).toFixed(3)}
);

bool inPrint = isBody &&
  all(greaterThanEqual(printUv, vec2(0.0))) &&
  all(lessThanEqual(printUv, vec2(1.0)));

if (inPrint && !isBack && swFrontEnabled) {
  vec4 art = texture2D(swFrontMap, printUv);
  diffuseColor.rgb = mix(diffuseColor.rgb, art.rgb, art.a);
}

if (inPrint && isBack && swBackEnabled) {
  vec4 art = texture2D(swBackMap, vec2(1.0 - printUv.x, printUv.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, art.rgb, art.a);
}

if (inPrint && !isBack && swLogoEnabled) {
  vec4 logo = texture2D(swLogoMap, vec2(printUv.x, 1.0 - printUv.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, logo.rgb, logo.a);
}`

export default function WomenSweatshirtGLB() {
  const { scene } = useGLTF(MODEL_URL)

  const pattern = useDesignStore((s) => s.sweatshirtPattern ?? 'solid') as PatternMode
  const frontColor = useDesignStore((s) => s.colors.sweatshirtFront)
  const backColor = useDesignStore((s) => s.colors.sweatshirtBack)
  const sleeveColor = useDesignStore((s) => s.colors.sweatshirtSleeve)
  const cuffColor = useDesignStore((s) => s.colors.sweatshirtCuff)
  const neckColor = useDesignStore((s) => s.colors.sweatshirtNeck)
  const hemColor = useDesignStore((s) => s.colors.sweatshirtHem)
  const stripeColor = useDesignStore((s) => s.colors.sweatshirtStripe ?? STRIPE_COLOR)
  const frontImage = useDesignStore((s) => s.sweatshirtFrontImage)
  const backImage = useDesignStore((s) => s.sweatshirtBackImage)
  const centerLogo = useDesignStore((s) => s.logoCenter)
  const rightLogo = useDesignStore((s) => s.logoRight)

  const logoLayer = useMemo(() => makeLogoTexture(), [])

  // Clone the model, tag its parts and set up the shader once.
  const { model, uniforms } = useMemo(() => {
    const cloned = scene.clone(true)
    const uniforms: Uniforms = createUniforms(logoLayer.texture)

    cloned.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return

      mesh.geometry = mesh.geometry.clone()

      const materials = getMaterials(mesh).map((material) => material.clone())
      mesh.material = Array.isArray(mesh.material) ? materials : materials[0]

      const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
      const partIds = new Float32Array(position.count)
      mesh.geometry.setAttribute('sweatshirtUv', mesh.geometry.getAttribute('uv').clone())

      buildConnectedComponents(mesh.geometry).forEach((component) => {
        const part = classifyComponent(component)

        component.vertices.forEach((vertex) => {
          partIds[vertex] = PART[part]
        })
      })

      mesh.geometry.setAttribute('sweatshirtPart', new THREE.BufferAttribute(partIds, 1))
      mesh.geometry.setAttribute(
        'color',
        new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3),
      )

      mesh.castShadow = true
      mesh.receiveShadow = true

      materials.forEach((material) => {
        if (!(material instanceof THREE.MeshStandardMaterial)) return

        // Keep normal and roughness maps for fabric detail.
        if (material.map) uniforms.designMap.value = material.map
        material.map = null
        material.color.set('#ffffff')
        material.vertexColors = true

        material.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, {
            swFrontMap: uniforms.frontMap,
            swBackMap: uniforms.backMap,
            swLogoMap: uniforms.logoMap,
            swFrontEnabled: uniforms.frontEnabled,
            swBackEnabled: uniforms.backEnabled,
            swLogoEnabled: uniforms.logoEnabled,
            seamBackColor: uniforms.backColor,
            seamSplit: uniforms.split,
            swDesignMap: uniforms.designMap,
            swBlock: uniforms.block,
            swUpperColor: uniforms.upperColor,
            swLowerColor: uniforms.lowerColor,
            swStripeColor: uniforms.stripeColor,
          })

          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', VERTEX_HEADER)
            .replace('#include <begin_vertex>', VERTEX_BODY)

          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', FRAGMENT_HEADER)
            .replace('#include <color_fragment>', FRAGMENT_BODY)
        }

        material.customProgramCacheKey = () => 'women-sweatshirt-artwork-logos-v6'
        material.needsUpdate = true
      })
    })

    cloned.updateMatrixWorld(true)

    const bounds = new THREE.Box3().setFromObject(cloned)
    const size = bounds.getSize(new THREE.Vector3())
    const center = bounds.getCenter(new THREE.Vector3())

    if (size.y > 0) {
      const scale = 8 / size.y
      cloned.scale.setScalar(scale)
      cloned.position.copy(center).multiplyScalar(-scale)
    }

    cloned.updateMatrixWorld(true)

    return { model: cloned, uniforms }
  }, [scene, logoLayer])

  // Solid, Custom and Color Block colors.
  useEffect(() => {
    const colors = [
      frontColor,
      backColor,
      sleeveColor,
      cuffColor,
      hemColor,
      neckColor,
    ].map((value) => new THREE.Color(value))

    uniforms.backColor.value.set(backColor)
    uniforms.split.value = pattern === 'custom'
    uniforms.block.value = pattern === 'color-block'
    uniforms.upperColor.value.set(backColor)
    uniforms.lowerColor.value.set(frontColor)
    uniforms.stripeColor.value.set(stripeColor)

    model.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return

      const parts = mesh.geometry.getAttribute('sweatshirtPart') as THREE.BufferAttribute
      const color = mesh.geometry.getAttribute('color') as THREE.BufferAttribute

      for (let i = 0; i < parts.count; i++) {
        const part = parts.getX(i)
        const next = pattern === 'solid' ? colors[PART.front] : colors[part]

        color.setXYZ(i, next.r, next.g, next.b)
      }

      color.needsUpdate = true
    })
  }, [model, uniforms, pattern, frontColor, backColor, sleeveColor, cuffColor, neckColor, hemColor, stripeColor])

  // Draw only the center and right chest logos.
  useEffect(() => {
    const { canvas, texture } = logoLayer
    const context = canvas.getContext('2d')
    if (!context) return

    context.clearRect(0, 0, canvas.width, canvas.height)
    texture.needsUpdate = true
    uniforms.logoEnabled.value = Boolean(centerLogo || rightLogo)

    let cancelled = false

    // x: bigger moves right on screen. y: bigger moves up.
    // w and h: the largest area the logo can fill.
    const logos = [
      // Center chest.
      { src: centerLogo, x: 0.003, y: 1.248, w: 0.045, h: 0.044 },

      // Right chest.
      { src: rightLogo, x: 0.081, y: 1.228, w: 0.06, h: 0.043 },
    ]

    logos.forEach(({ src, x, y, w, h }) => {
      if (!src) return

      const image = new Image()

      image.onload = () => {
        if (cancelled) return

        const unitX = canvas.width / (PRINT_X_MAX - PRINT_X_MIN)
        const unitY = canvas.height / (PRINT_Y_MAX - PRINT_Y_MIN)

        const scale = Math.min((w * unitX) / image.width, (h * unitY) / image.height)

        const width = image.width * scale
        const height = image.height * scale
        const px = (x - PRINT_X_MIN) * unitX
        const py = (PRINT_Y_MAX - y) * unitY

        context.drawImage(image, px - width / 2, py - height / 2, width, height)
        texture.needsUpdate = true
      }

      image.src = src
    })

    return () => {
      cancelled = true
    }
  }, [uniforms, logoLayer, centerLogo, rightLogo])

  // Load front and back print images.
  useEffect(() => {
    const loader = new THREE.TextureLoader()
    const loaded: THREE.Texture[] = []
    let cancelled = false

    const apply = (source: string | null, side: 'front' | 'back') => {
      uniforms[`${side}Enabled`].value = false
      uniforms[`${side}Map`].value = null
      if (!source) return

      const texture = loader.load(source, () => {
        if (cancelled) return
        uniforms[`${side}Map`].value = texture
        uniforms[`${side}Enabled`].value = true
      })
      texture.colorSpace = THREE.SRGBColorSpace
      loaded.push(texture)
    }

    apply(frontImage, 'front')
    apply(backImage, 'back')

    return () => {
      cancelled = true
      loaded.forEach((texture) => texture.dispose())
    }
  }, [uniforms, frontImage, backImage])

  useEffect(() => () => logoLayer.texture.dispose(), [logoLayer])

  return <primitive object={model} />
}

useGLTF.preload(MODEL_URL)