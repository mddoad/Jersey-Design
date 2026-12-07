import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useDesignStore } from '../../store/designStore'

const MODEL_URL = '/models/women/hoodie/scene.gltf'

const MODEL_X_MIN = -0.235
const MODEL_X_MAX = 0.237
const MODEL_Y_MIN = 0.96
const MODEL_Y_MAX = 1.575

// Artwork print area aligned to the user's marked upper-chest / upper-back
// placement. The narrower vertical range keeps the image inside that target.
const ARTWORK_X_MIN = -0.11
const ARTWORK_X_MAX = 0.11
const ARTWORK_Y_MIN = 1.29
const ARTWORK_Y_MAX = 1.44

const LOGO_CANVAS_SIZE = 1024
const LOGO_X_MIN = -0.235
const LOGO_X_MAX = 0.237
const LOGO_Y_MIN = 1.34
const LOGO_Y_MAX = 1.575

const PART = {
  front: 0,
  back: 1,
  hood: 2,
  sleeve: 3,
  cuff: 4,
} as const

type HoodiePart = keyof typeof PART
type HoodiePattern = 'solid' | 'custom' | 'color-block'

interface HoodieColors {
  front: string
  back: string
  hood: string
  sleeve: string
  cuff: string
}

function getHoodiePart(meshName: string): HoodiePart | null {
  // The women's GLB uses node names Object_5 ... Object_89.
  // These groups are assigned from the indexed-geometry bounds in scene.bin:
  // torso panels, arm panels, wrist ribbing, hood panels and hood trim.
  const frontMeshes = new Set([
    'Object_23', 'Object_24', 'Object_25',
  ])

  const backMeshes = new Set([
    'Object_26', 'Object_27', 'Object_28',
  ])

  const sleeveMeshes = new Set([
    'Object_8', 'Object_9', 'Object_10',
    'Object_17', 'Object_18', 'Object_19',
  ])

  const cuffMeshes = new Set([
    'Object_5', 'Object_6', 'Object_7',
    'Object_14', 'Object_15', 'Object_16',
    'Object_39', 'Object_41', 'Object_46', 'Object_48',
  ])

  const hoodMeshes = new Set([
    // Inner hood panel (previously unassigned, so it stayed white)
    'Object_11', 'Object_12', 'Object_13',
    'Object_20', 'Object_21', 'Object_22',
    'Object_32', 'Object_33', 'Object_34',
    'Object_35', 'Object_36', 'Object_37',
    'Object_43', 'Object_44', 'Object_50', 'Object_51',
    'Object_53', 'Object_55', 'Object_57', 'Object_59',
    'Object_69', 'Object_71', 'Object_73', 'Object_75',
    'Object_85', 'Object_86', 'Object_88', 'Object_89',
  ])

  if (frontMeshes.has(meshName)) return 'front'
  if (backMeshes.has(meshName)) return 'back'
  if (sleeveMeshes.has(meshName)) return 'sleeve'
  if (cuffMeshes.has(meshName)) return 'cuff'
  if (hoodMeshes.has(meshName)) return 'hood'

  // The separate lower hem follows the front/body colour rather than hood.
  if (['Object_29', 'Object_30', 'Object_31'].includes(meshName)) {
    return 'front'
  }

  return null
}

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

  const canvasX =
    ((x - LOGO_X_MIN) / (LOGO_X_MAX - LOGO_X_MIN)) * LOGO_CANVAS_SIZE
  const canvasY =
    ((LOGO_Y_MAX - y) / (LOGO_Y_MAX - LOGO_Y_MIN)) * LOGO_CANVAS_SIZE
  const pixelWidth =
    (drawWidth / (LOGO_X_MAX - LOGO_X_MIN)) * LOGO_CANVAS_SIZE
  const pixelHeight =
    (drawHeight / (LOGO_Y_MAX - LOGO_Y_MIN)) * LOGO_CANVAS_SIZE

  context.drawImage(
    image,
    canvasX - pixelWidth / 2,
    canvasY - pixelHeight / 2,
    pixelWidth,
    pixelHeight,
  )
}

function getMaterials(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material]
}

function applyHoodieColors(
  model: THREE.Group,
  colors: HoodieColors,
  pattern: HoodiePattern,
  logoTexture: THREE.CanvasTexture,
) {
  const solidColor = new THREE.Color(colors.front)
  const partColors: THREE.Color[] = []
  partColors[PART.front] = new THREE.Color(colors.front)
  partColors[PART.back] = new THREE.Color(colors.back)
  partColors[PART.hood] = new THREE.Color(colors.hood)
  partColors[PART.sleeve] = new THREE.Color(colors.sleeve)
  partColors[PART.cuff] = new THREE.Color(colors.cuff)

  const colorBlockTop = new THREE.Color(colors.back)

  model.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return

    const geometry = mesh.geometry
    const partAttribute = geometry.getAttribute('hoodiePart')
    const position = geometry.getAttribute('position')
    if (!partAttribute || !position) return

    const partId = partAttribute.getX(0)
    const partColor = partColors[partId] ?? solidColor
    void partColor

    let colorAttribute = geometry.getAttribute(
      'color',
    ) as THREE.BufferAttribute | undefined

    if (!colorAttribute || colorAttribute.count !== position.count) {
      colorAttribute = new THREE.BufferAttribute(
        new Float32Array(position.count * 3),
        3,
      )
      geometry.setAttribute('color', colorAttribute)
    }

    const colorArray = colorAttribute.array as Float32Array
    for (let i = 0; i < position.count; i++) {
      const color = pattern === 'solid'
        ? solidColor
        : partColors[partAttribute.getX(i)] ?? solidColor

      const offset = i * 3
      colorArray[offset] = color.r
      colorArray[offset + 1] = color.g
      colorArray[offset + 2] = color.b
    }
    colorAttribute.needsUpdate = true

    getMaterials(mesh).forEach((material) => {
      if (
        !(material instanceof THREE.MeshStandardMaterial) &&
        !(material instanceof THREE.MeshPhysicalMaterial)
      ) {
        return
      }

      // Keep the GLB's original texture maps; vertex colours tint the fabric.
      material.color.set('#ffffff')
      material.vertexColors = true
      material.roughness = 0.9
      material.metalness = 0

      const colorBlockUniforms = (material.userData.womenHoodieColorBlock ??= {
        enabled: { value: false },
        threshold: { value: MODEL_Y_MIN + (MODEL_Y_MAX - MODEL_Y_MIN) * 0.68 },
        topColor: { value: colorBlockTop.clone() },
      })
      colorBlockUniforms.enabled.value = pattern === 'color-block'
      colorBlockUniforms.topColor.value.copy(colorBlockTop)

      const decalUniforms = (material.userData.womenHoodieDecals ??= {
        frontMap: { value: null },
        backMap: { value: null },
        frontEnabled: { value: false },
        backEnabled: { value: false },
        logoMap: { value: logoTexture },
        logoEnabled: { value: false },
      })
      decalUniforms.logoMap.value = logoTexture

      material.onBeforeCompile = (shader) => {
        shader.uniforms.womenHoodieColorBlockEnabled =
          colorBlockUniforms.enabled
        shader.uniforms.womenHoodieColorBlockThreshold =
          colorBlockUniforms.threshold
        shader.uniforms.womenHoodieColorBlockTop =
          colorBlockUniforms.topColor
        shader.uniforms.womenHoodieFrontImage = decalUniforms.frontMap
        shader.uniforms.womenHoodieBackImage = decalUniforms.backMap
        shader.uniforms.womenHoodieFrontImageEnabled =
          decalUniforms.frontEnabled
        shader.uniforms.womenHoodieBackImageEnabled =
          decalUniforms.backEnabled
        shader.uniforms.womenHoodieLogo = decalUniforms.logoMap
        shader.uniforms.womenHoodieLogoEnabled = decalUniforms.logoEnabled

        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          `#include <common>
attribute float hoodiePart;
varying float vWomenHoodieY;
varying float vWomenHoodieX;
varying float vWomenHoodiePart;`,
        )

        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vWomenHoodieY = position.y;
vWomenHoodieX = position.x;
vWomenHoodiePart = hoodiePart;`,
        )

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
uniform bool womenHoodieColorBlockEnabled;
uniform float womenHoodieColorBlockThreshold;
uniform vec3 womenHoodieColorBlockTop;
uniform sampler2D womenHoodieFrontImage;
uniform sampler2D womenHoodieBackImage;
uniform bool womenHoodieFrontImageEnabled;
uniform bool womenHoodieBackImageEnabled;
uniform sampler2D womenHoodieLogo;
uniform bool womenHoodieLogoEnabled;
varying float vWomenHoodieY;
varying float vWomenHoodieX;
varying float vWomenHoodiePart;`,
        )

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
if (
  womenHoodieColorBlockEnabled &&
  vWomenHoodieY >= womenHoodieColorBlockThreshold &&
  (vWomenHoodiePart < 0.5 || (vWomenHoodiePart > 0.5 && vWomenHoodiePart < 1.5))
) {
  diffuseColor.rgb = womenHoodieColorBlockTop;
}
vec2 womenHoodieUv = vec2(
  (vWomenHoodieX - ${ARTWORK_X_MIN.toFixed(3)}) / ${(ARTWORK_X_MAX - ARTWORK_X_MIN).toFixed(3)},
  (vWomenHoodieY - ${ARTWORK_Y_MIN.toFixed(3)}) / ${(ARTWORK_Y_MAX - ARTWORK_Y_MIN).toFixed(3)}
);
if (
  womenHoodieUv.x >= 0.0 && womenHoodieUv.x <= 1.0 &&
  womenHoodieUv.y >= 0.0 && womenHoodieUv.y <= 1.0
) {
  if (vWomenHoodiePart < 0.5 && womenHoodieFrontImageEnabled) {
    vec4 decal = texture2D(womenHoodieFrontImage, womenHoodieUv);
    diffuseColor.rgb = mix(diffuseColor.rgb, decal.rgb, decal.a);
  } else if (vWomenHoodiePart > 0.5 && vWomenHoodiePart < 1.5 && womenHoodieBackImageEnabled) {
    vec2 backUv = vec2(1.0 - womenHoodieUv.x, womenHoodieUv.y);
    vec4 decal = texture2D(womenHoodieBackImage, backUv);
    diffuseColor.rgb = mix(diffuseColor.rgb, decal.rgb, decal.a);
  }
}
vec2 womenHoodieLogoUv = vec2(
  (vWomenHoodieX - ${LOGO_X_MIN.toFixed(3)}) / ${(LOGO_X_MAX - LOGO_X_MIN).toFixed(3)},
  (${LOGO_Y_MAX.toFixed(3)} - vWomenHoodieY) / ${(LOGO_Y_MAX - LOGO_Y_MIN).toFixed(3)}
);
if (
  vWomenHoodiePart < 0.5 &&
  womenHoodieLogoEnabled &&
  womenHoodieLogoUv.x >= 0.0 && womenHoodieLogoUv.x <= 1.0 &&
  womenHoodieLogoUv.y >= 0.0 && womenHoodieLogoUv.y <= 1.0
) {
  vec4 logo = texture2D(womenHoodieLogo, womenHoodieLogoUv);
  diffuseColor.rgb = mix(diffuseColor.rgb, logo.rgb, logo.a);
}`,
        )
      }

      material.customProgramCacheKey = () =>
        'women-hoodie-parts-colorblock-front-back-artwork-chest-logos-v2'
      material.needsUpdate = true
    })
  })
}

export default function WomenHoodieGLB() {
  const { scene } = useGLTF(MODEL_URL)

  const hoodieBody = useDesignStore((state) => state.colors.hoodieBody)
  const hoodieBack = useDesignStore((state) => state.colors.hoodieBack)
  const hoodieHood = useDesignStore((state) => state.colors.hoodieHood)
  const hoodieSleeve = useDesignStore((state) => state.colors.hoodieSleeve)
  const hoodieCuff = useDesignStore((state) => state.colors.hoodieCuff)
  const hoodiePattern = useDesignStore(
    (state) => state.hoodiePattern ?? 'solid',
  )

  const hoodieFrontImage = useDesignStore((state) => state.hoodieFrontImage)
  const hoodieBackImage = useDesignStore((state) => state.hoodieBackImage)
  const leftLogo = useDesignStore((state) => state.logo)
  const centerLogo = useDesignStore((state) => state.logoCenter)
  const rightLogo = useDesignStore((state) => state.logoRight)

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

    clonedModel.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return

      mesh.geometry = mesh.geometry.clone()

      const originalMaterials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]
      const clonedMaterials = originalMaterials.map((material) =>
        material.clone(),
      )
      mesh.material = Array.isArray(mesh.material)
        ? clonedMaterials
        : clonedMaterials[0]

      const part = getHoodiePart(mesh.name)
      if (!part) return

      const position = mesh.geometry.getAttribute('position')
      const vertexCount = position.count
      const partArray = new Float32Array(vertexCount)
      partArray.fill(PART[part])

      mesh.geometry.setAttribute(
        'hoodiePart',
        new THREE.BufferAttribute(partArray, 1),
      )

      mesh.castShadow = true
      mesh.receiveShadow = true
    })

    clonedModel.updateMatrixWorld(true)

    const bounds = new THREE.Box3().setFromObject(clonedModel)
    const size = bounds.getSize(new THREE.Vector3())
    const center = bounds.getCenter(new THREE.Vector3())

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
    applyHoodieColors(
      model,
      {
        front: hoodieBody,
        back: hoodieBack,
        hood: hoodieHood,
        sleeve: hoodieSleeve,
        cuff: hoodieCuff,
      },
      hoodiePattern,
      logoLayer.texture,
    )
  }, [
    model,
    hoodieBody,
    hoodieBack,
    hoodieHood,
    hoodieSleeve,
    hoodieCuff,
    hoodiePattern,
    logoLayer.texture,
  ])

  useEffect(() => {
    const { canvas, texture } = logoLayer
    const context = canvas.getContext('2d')
    if (!context) return

    context.clearRect(0, 0, canvas.width, canvas.height)

    const sources = [
      // Move all three chest logos lower on the chest by 0.06 model units.
      { src: leftLogo, x: -0.115, y: 1.43, width: 0.055, height: 0.055 },
      { src: centerLogo, x: 0, y: 1.405, width: 0.06, height: 0.06 },
      { src: rightLogo, x: 0.115, y: 1.43, width: 0.055, height: 0.055 },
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
      getMaterials(mesh).forEach((material) => {
        const uniforms = material.userData.womenHoodieDecals
        if (uniforms) {
          uniforms.logoMap.value = texture
          uniforms.logoEnabled.value = Boolean(leftLogo || centerLogo || rightLogo)
        }
      })
    })

    return () => {
      cancelled = true
      images.forEach((image) => {
        image.onload = null
      })
    }
  }, [model, logoLayer, leftLogo, centerLogo, rightLogo])

  useEffect(() => {
    const loader = new THREE.TextureLoader()
    const loadedTextures: THREE.Texture[] = []

    const updateImage = (
      image: string | null,
      side: 'frontMap' | 'backMap',
    ) => {
      model.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh) return

        getMaterials(mesh).forEach((material) => {
          const uniforms = material.userData.womenHoodieDecals
          if (uniforms) {
            uniforms[side].value = null
            uniforms[
              side === 'frontMap' ? 'frontEnabled' : 'backEnabled'
            ].value = false
          }
        })
      })

      if (!image) return

      const texture = loader.load(image)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.needsUpdate = true
      loadedTextures.push(texture)

      model.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh) return

        getMaterials(mesh).forEach((material) => {
          const uniforms = material.userData.womenHoodieDecals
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

    return () => {
      loadedTextures.forEach((texture) => texture.dispose())
    }
  }, [model, hoodieFrontImage, hoodieBackImage])

  useEffect(() => () => logoLayer.texture.dispose(), [logoLayer])

  return <primitive object={model} />
}

useGLTF.preload(MODEL_URL)
