import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { useDesignStore } from '../../store/designStore'

const MODEL_URL = '/models/men/sweatshirt/scene.gltf'

const PART = {
  front: 0,
  back: 1,
  sleeve: 2,
  cuff: 3,
  hem: 4,
  neck: 5,
} as const

type PartName = keyof typeof PART
type PatternMode = 'solid' | 'custom' | 'color-block'

// Front and back artwork areas, from the marked boxes.
const FRONT_PRINT = { xMin: -1.05, xMax: 1.05, yMin: 12.82, yMax: 14.25 }
const BACK_PRINT = { xMin: -1.19, xMax: 1.19, yMin: 13.18, yMax: 14.85 }

function printUvShader(name: string, area: typeof FRONT_PRINT) {
  return `vec2 ${name} = vec2(
  (vSweatshirtPosition.x - (${area.xMin.toFixed(3)})) /
    ${(area.xMax - area.xMin).toFixed(3)},
  (vSweatshirtPosition.y - ${area.yMin.toFixed(3)}) /
    ${(area.yMax - area.yMin).toFixed(3)}
);`
}

// Separate coordinate area for the three chest logos.
const LOGO_X_MIN = -1.35
const LOGO_X_MAX = 1.35
const LOGO_Y_MIN = 13.6
const LOGO_Y_MAX = 15.6

interface ComponentBounds {
  vertices: number[]
  min: THREE.Vector3
  max: THREE.Vector3
  center: THREE.Vector3
}

function findRoot(parent: Int32Array, value: number): number {
  let root = value

  while (parent[root] !== root) {
    root = parent[root]
  }

  while (parent[value] !== value) {
    const next = parent[value]
    parent[value] = root
    value = next
  }

  return root
}

function buildConnectedComponents(
  geometry: THREE.BufferGeometry,
): ComponentBounds[] {
  const position = geometry.getAttribute(
    'position',
  ) as THREE.BufferAttribute

  const index = geometry.getIndex()
  const parent = new Int32Array(position.count)

  for (let i = 0; i < parent.length; i++) {
    parent[i] = i
  }

  const join = (a: number, b: number) => {
    const rootA = findRoot(parent, a)
    const rootB = findRoot(parent, b)

    if (rootA !== rootB) {
      parent[rootB] = rootA
    }
  }

  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i)
      const b = index.getX(i + 1)
      const c = index.getX(i + 2)

      join(a, b)
      join(b, c)
    }
  } else {
    for (let i = 0; i < position.count; i += 3) {
      join(i, i + 1)
      join(i + 1, i + 2)
    }
  }

  const groups = new Map<number, number[]>()

  for (let i = 0; i < position.count; i++) {
    const root = findRoot(parent, i)
    const vertices = groups.get(root)

    if (vertices) {
      vertices.push(i)
    } else {
      groups.set(root, [i])
    }
  }

  const components: ComponentBounds[] = []
  const point = new THREE.Vector3()

  groups.forEach((vertices) => {
    const min = new THREE.Vector3(
      Infinity,
      Infinity,
      Infinity,
    )

    const max = new THREE.Vector3(
      -Infinity,
      -Infinity,
      -Infinity,
    )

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
    })
  })

  return components
}

function classifyComponent(
  component: ComponentBounds,
): PartName {
  const { center } = component

  if (center.y > 15.8) return 'neck'
  if (center.y < 10.0) return 'hem'
  if (Math.abs(center.x) > 4.5) return 'cuff'
  if (Math.abs(center.x) > 2.7) return 'sleeve'

  return center.z >= 0 ? 'front' : 'back'
}

function getMaterials(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material)
    ? mesh.material
    : [mesh.material]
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

export default function MenSweatshirtGLB() {
  const { scene } = useGLTF(MODEL_URL)

  const pattern = useDesignStore(
    (s) => s.sweatshirtPattern ?? 'solid',
  ) as PatternMode

  const frontColor = useDesignStore(
    (s) => s.colors.sweatshirtFront,
  )

  const backColor = useDesignStore(
    (s) => s.colors.sweatshirtBack,
  )

  const sleeveColor = useDesignStore(
    (s) => s.colors.sweatshirtSleeve,
  )

  const cuffColor = useDesignStore(
    (s) => s.colors.sweatshirtCuff,
  )

  const neckColor = useDesignStore(
    (s) => s.colors.sweatshirtNeck,
  )

  const hemColor = useDesignStore(
    (s) => s.colors.sweatshirtHem,
  )

  const frontImage = useDesignStore(
    (s) => s.sweatshirtFrontImage,
  )

  const backImage = useDesignStore(
    (s) => s.sweatshirtBackImage,
  )

  const leftLogo = useDesignStore((s) => s.logo)
  const centerLogo = useDesignStore((s) => s.logoCenter)
  const rightLogo = useDesignStore((s) => s.logoRight)

  const logoLayer = useMemo(
    () => makeLogoTexture(),
    [],
  )

  // Clone the model and preserve the original texture.
  const model = useMemo(() => {
    const cloned = scene.clone(true)

    cloned.traverse((object) => {
      const mesh = object as THREE.Mesh

      if (!mesh.isMesh) return

      mesh.geometry = mesh.geometry.clone()

      const originalMaterials = getMaterials(mesh)

      const clonedMaterials = originalMaterials.map(
        (material) => {
          const clonedMaterial = material.clone()

          if (
            clonedMaterial instanceof THREE.MeshStandardMaterial ||
            clonedMaterial instanceof THREE.MeshPhysicalMaterial
          ) {
            // Keep the original texture for the Color Block mask.
            clonedMaterial.userData.sweatshirtOriginalMap =
              clonedMaterial.map

            // Remove the texture from normal material rendering.
            clonedMaterial.map = null
          }

          return clonedMaterial
        },
      )

      mesh.material = Array.isArray(mesh.material)
        ? clonedMaterials
        : clonedMaterials[0]

      const position = mesh.geometry.getAttribute(
        'position',
      ) as THREE.BufferAttribute

      const components = buildConnectedComponents(
        mesh.geometry,
      )

      const partIds = new Float32Array(position.count)

      components.forEach((component) => {
        const part = classifyComponent(component)

        component.vertices.forEach((vertex) => {
          partIds[vertex] = PART[part]
        })
      })

      mesh.geometry.setAttribute(
        'sweatshirtPart',
        new THREE.BufferAttribute(partIds, 1),
      )

      mesh.castShadow = true
      mesh.receiveShadow = true

      getMaterials(mesh).forEach((material) => {
        if (
          material instanceof THREE.MeshStandardMaterial ||
          material instanceof THREE.MeshPhysicalMaterial
        ) {
          material.color.set('#ffffff')
          material.vertexColors = true
          material.needsUpdate = true
        }
      })
    })

    cloned.updateMatrixWorld(true)

    const bounds = new THREE.Box3().setFromObject(cloned)
    const size = bounds.getSize(new THREE.Vector3())
    const center = bounds.getCenter(new THREE.Vector3())

    if (size.y > 0) {
      const scale = 8 / size.y

      cloned.scale.setScalar(scale)

      cloned.position.set(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale,
      )
    }

    cloned.updateMatrixWorld(true)

    return cloned
  }, [scene])

  // Apply Solid, Custom and Color Block vertex colors.
  useEffect(() => {
    const colors = [
      new THREE.Color(frontColor),
      new THREE.Color(backColor),
      new THREE.Color(sleeveColor),
      new THREE.Color(cuffColor),
      new THREE.Color(hemColor),
      new THREE.Color(neckColor),
    ]

    const solid = new THREE.Color(frontColor)

    model.traverse((object) => {
      const mesh = object as THREE.Mesh

      if (!mesh.isMesh) return

      const geometry = mesh.geometry

      const position = geometry.getAttribute(
        'position',
      ) as THREE.BufferAttribute

      const partAttribute = geometry.getAttribute(
        'sweatshirtPart',
      ) as THREE.BufferAttribute

      if (!position || !partAttribute) return

      let colorAttribute = geometry.getAttribute(
        'color',
      ) as THREE.BufferAttribute | undefined

      if (
        !colorAttribute ||
        colorAttribute.count !== position.count
      ) {
        colorAttribute = new THREE.BufferAttribute(
          new Float32Array(position.count * 3),
          3,
        )

        geometry.setAttribute('color', colorAttribute)
      }

      const array = colorAttribute.array as Float32Array

      for (let i = 0; i < position.count; i++) {
        const part = partAttribute.getX(i)

        let color = solid.clone()

        // Solid mode: one color across the entire sweatshirt.
        if (pattern === 'solid') {
          color = solid
        }

        // Custom mode: retain independent part colors.
        else if (pattern === 'custom') {
          color = colors[part] ?? solid
        }

        // Color Block mode:
        // Body and sleeves use the original texture mask.
        // Ribbing parts keep their independent colors.
        else if (pattern === 'color-block') {
          if (
            part === PART.front ||
            part === PART.back ||
            part === PART.sleeve
          ) {
            color = new THREE.Color('#ffffff')
          } else {
            color = colors[part] ?? solid
          }
        }

        const offset = i * 3

        array[offset] = color.r
        array[offset + 1] = color.g
        array[offset + 2] = color.b
      }

      colorAttribute.needsUpdate = true
    })
  }, [
    model,
    pattern,
    frontColor,
    backColor,
    sleeveColor,
    cuffColor,
    neckColor,
    hemColor,
  ])

  // Build the chest logo texture.
  useEffect(() => {
    const { canvas, texture } = logoLayer

    const context = canvas.getContext('2d')
    if (!context) return

    context.clearRect(
      0,
      0,
      canvas.width,
      canvas.height,
    )

    const images: HTMLImageElement[] = []
    let cancelled = false

    // Small, equal-sized chest logos.
    const sources = [
      { src: leftLogo, x: -0.90, y: 15.01, w: 0.40, h: 0.36 },
      { src: centerLogo, x: -0.05, y: 14.42, w: 0.40, h: 0.36 },
      { src: rightLogo, x: 0.90, y: 15.01, w: 0.40, h: 0.36 },
    ]

    sources.forEach(({ src, x, y, w, h }) => {
      if (!src) return

      const image = new Image()
      images.push(image)

      image.onload = () => {
        if (cancelled) return

        // Fill the logo box.
        const drawWidth =
          (w / (LOGO_X_MAX - LOGO_X_MIN)) * canvas.width

        const drawHeight =
          (h / (LOGO_Y_MAX - LOGO_Y_MIN)) * canvas.height

        const px =
          ((x - LOGO_X_MIN) /
            (LOGO_X_MAX - LOGO_X_MIN)) *
          canvas.width

        const py =
          ((LOGO_Y_MAX - y) /
            (LOGO_Y_MAX - LOGO_Y_MIN)) *
          canvas.height

        context.drawImage(
          image,
          px - drawWidth / 2,
          py - drawHeight / 2,
          drawWidth,
          drawHeight,
        )

        texture.needsUpdate = true
      }

      image.src = src
    })

    texture.needsUpdate = true

    return () => {
      cancelled = true

      images.forEach((image) => {
        image.onload = null
      })
    }
  }, [
    logoLayer,
    leftLogo,
    centerLogo,
    rightLogo,
  ])

  // Configure the artwork, logo and Color Block shader.
  useEffect(() => {
    model.traverse((object) => {
      const mesh = object as THREE.Mesh

      if (!mesh.isMesh) return

      getMaterials(mesh).forEach((material) => {
        if (
          !(material instanceof THREE.MeshStandardMaterial) &&
          !(material instanceof THREE.MeshPhysicalMaterial)
        ) {
          return
        }

        const uniforms =
          (material.userData.sweatshirtDecals ??= {
            colorBlockEnabled: { value: false },

            originalColorMap: {
              value:
                material.userData.sweatshirtOriginalMap ?? null,
            },

            upperColor: {
              value: new THREE.Color('#ffffff'),
            },

            lowerColor: {
              value: new THREE.Color('#ffffff'),
            },

            frontMap: { value: null },
            backMap: { value: null },

            frontEnabled: { value: false },
            backEnabled: { value: false },

            logoMap: { value: logoLayer.texture },
            logoEnabled: { value: false },
          })

        material.onBeforeCompile = (shader) => {
          shader.uniforms.sweatshirtFrontMap =
            uniforms.frontMap

          shader.uniforms.sweatshirtBackMap =
            uniforms.backMap

          shader.uniforms.sweatshirtFrontEnabled =
            uniforms.frontEnabled

          shader.uniforms.sweatshirtBackEnabled =
            uniforms.backEnabled

          shader.uniforms.sweatshirtLogoMap =
            uniforms.logoMap

          shader.uniforms.sweatshirtLogoEnabled =
            uniforms.logoEnabled

          shader.uniforms.sweatshirtColorBlockEnabled =
            uniforms.colorBlockEnabled

          shader.uniforms.sweatshirtOriginalColorMap =
            uniforms.originalColorMap

          shader.uniforms.sweatshirtUpperColor =
            uniforms.upperColor

          shader.uniforms.sweatshirtLowerColor =
            uniforms.lowerColor

          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
attribute float sweatshirtPart;
varying vec3 vSweatshirtPosition;
varying float vSweatshirtPart;
varying vec2 vSweatshirtUv;`,
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
vSweatshirtPosition = position;
vSweatshirtPart = sweatshirtPart;
vSweatshirtUv = uv;`,
            )

          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
uniform sampler2D sweatshirtFrontMap;
uniform sampler2D sweatshirtBackMap;
uniform bool sweatshirtFrontEnabled;
uniform bool sweatshirtBackEnabled;
uniform sampler2D sweatshirtLogoMap;
uniform bool sweatshirtLogoEnabled;
uniform bool sweatshirtColorBlockEnabled;
uniform sampler2D sweatshirtOriginalColorMap;
uniform vec3 sweatshirtUpperColor;
uniform vec3 sweatshirtLowerColor;

varying vec2 vSweatshirtUv;
varying vec3 vSweatshirtPosition;
varying float vSweatshirtPart;`,
            )
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>

// COLOR BLOCK DESIGN
// The original model texture supplies the curved panel mask.
// The selected colors replace the original maroon and blue.

if (
  sweatshirtColorBlockEnabled &&
  (
    vSweatshirtPart < 0.5 ||
    (vSweatshirtPart > 0.5 && vSweatshirtPart < 1.5) ||
    (vSweatshirtPart > 1.5 && vSweatshirtPart < 2.5)
  )
) {
  vec4 originalFabric = texture2D(
    sweatshirtOriginalColorMap,
    vSweatshirtUv
  );

  // Original maroon texture regions are upper panels.
  // Original blue texture regions are lower panels.
  float upperMask = step(
    originalFabric.b,
    originalFabric.r
  );

  vec3 selectedColor = mix(
    sweatshirtLowerColor,
    sweatshirtUpperColor,
    upperMask
  );

  // Preserve some original fabric shading and texture.
  float fabricDetail = clamp(
    0.78 +
    dot(
      originalFabric.rgb,
      vec3(0.299, 0.587, 0.114)
    ) * 0.7,
    0.78,
    1.0
  );

  diffuseColor.rgb = selectedColor * fabricDetail;
}

// FRONT ARTWORK
${printUvShader('frontPrintUv', FRONT_PRINT)}
${printUvShader('backPrintUv', BACK_PRINT)}

if (
  vSweatshirtPart < 0.5 &&
  sweatshirtFrontEnabled &&
  frontPrintUv.x >= 0.0 &&
  frontPrintUv.x <= 1.0 &&
  frontPrintUv.y >= 0.0 &&
  frontPrintUv.y <= 1.0
) {
  vec4 printImage = texture2D(
    sweatshirtFrontMap,
    frontPrintUv
  );

  diffuseColor.rgb = mix(
    diffuseColor.rgb,
    printImage.rgb,
    printImage.a
  );
}

// BACK ARTWORK
if (
  vSweatshirtPart > 0.5 &&
  vSweatshirtPart < 1.5 &&
  sweatshirtBackEnabled &&
  backPrintUv.x >= 0.0 &&
  backPrintUv.x <= 1.0 &&
  backPrintUv.y >= 0.0 &&
  backPrintUv.y <= 1.0
) {
  vec2 backUv = vec2(
    1.0 - backPrintUv.x,
    backPrintUv.y
  );

  vec4 printImage = texture2D(
    sweatshirtBackMap,
    backUv
  );

  diffuseColor.rgb = mix(
    diffuseColor.rgb,
    printImage.rgb,
    printImage.a
  );
}

// CHEST LOGOS
if (
  vSweatshirtPart < 0.5 &&
  sweatshirtLogoEnabled &&
  vSweatshirtPosition.x >= -1.35 &&
  vSweatshirtPosition.x <= 1.35 &&
  vSweatshirtPosition.y >= 13.6 &&
  vSweatshirtPosition.y <= 15.6
) {
  vec2 logoUv = vec2(
    (vSweatshirtPosition.x - (-1.35)) / 2.70,
    1.0 - (
      (vSweatshirtPosition.y - 13.6) / 2.0
    )
  );

  vec4 logoImage = texture2D(
    sweatshirtLogoMap,
    logoUv
  );

  diffuseColor.rgb = mix(
    diffuseColor.rgb,
    logoImage.rgb,
    logoImage.a
  );
}`,
            )
        }

        material.customProgramCacheKey = () =>
          'men-sweatshirt-parts-artwork-logos-colorblock-v3'

        material.needsUpdate = true
      })
    })
  }, [model, logoLayer.texture])

  // Update Color Block shader uniforms.
  useEffect(() => {
    model.traverse((object) => {
      const mesh = object as THREE.Mesh

      if (!mesh.isMesh) return

      getMaterials(mesh).forEach((material) => {
        const uniforms =
          material.userData.sweatshirtDecals

        if (!uniforms) return

        uniforms.colorBlockEnabled.value =
          pattern === 'color-block' &&
          Boolean(uniforms.originalColorMap.value)

        // Same upper and lower colors on front and back.
        // The editor maps upper to sweatshirtBack
        // and lower to sweatshirtFront.
        uniforms.upperColor.value.set(backColor)
        uniforms.lowerColor.value.set(frontColor)
      })
    })
  }, [
    model,
    pattern,
    frontColor,
    backColor,
  ])

  // Load front and back artwork.
  useEffect(() => {
    const loader = new THREE.TextureLoader()
    const loaded: THREE.Texture[] = []

    const applyMap = (
      source: string | null,
      key: 'frontMap' | 'backMap',
      enabledKey: 'frontEnabled' | 'backEnabled',
    ) => {
      model.traverse((object) => {
        const mesh = object as THREE.Mesh

        if (!mesh.isMesh) return

        getMaterials(mesh).forEach((material) => {
          const uniforms =
            material.userData.sweatshirtDecals

          if (uniforms) {
            uniforms[key].value = null
            uniforms[enabledKey].value = false
          }
        })
      })

      if (!source) return

      const texture = loader.load(source)

      texture.colorSpace = THREE.SRGBColorSpace
      loaded.push(texture)

      model.traverse((object) => {
        const mesh = object as THREE.Mesh

        if (!mesh.isMesh) return

        getMaterials(mesh).forEach((material) => {
          const uniforms =
            material.userData.sweatshirtDecals

          if (uniforms) {
            uniforms[key].value = texture
            uniforms[enabledKey].value = true
          }
        })
      })
    }

    applyMap(
      frontImage,
      'frontMap',
      'frontEnabled',
    )

    applyMap(
      backImage,
      'backMap',
      'backEnabled',
    )

    return () => {
      loaded.forEach((texture) => texture.dispose())
    }
  }, [
    model,
    frontImage,
    backImage,
  ])

  // Update chest logos.
  useEffect(() => {
    const enabled = Boolean(
      leftLogo || centerLogo || rightLogo,
    )

    model.traverse((object) => {
      const mesh = object as THREE.Mesh

      if (!mesh.isMesh) return

      getMaterials(mesh).forEach((material) => {
        const uniforms =
          material.userData.sweatshirtDecals

        if (uniforms) {
          uniforms.logoMap.value = logoLayer.texture
          uniforms.logoEnabled.value = enabled
        }
      })
    })
  }, [
    model,
    logoLayer.texture,
    leftLogo,
    centerLogo,
    rightLogo,
  ])

  // Dispose logo texture when component unmounts.
  useEffect(
    () => () => {
      logoLayer.texture.dispose()
    },
    [logoLayer],
  )

  return <primitive object={model} />
}

useGLTF.preload(MODEL_URL)