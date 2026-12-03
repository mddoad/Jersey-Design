
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { useDesignStore } from '../../store/designStore'
import type {
  DesignColors,
  PoloPatternId,
} from '../../types/design'

const MODEL_URL = '/models/men/polo/scene.gltf'

type PoloPart =
  | 'front'
  | 'back'
  | 'upper'
  | 'lower'
  | 'pocket'
  | 'collar'
  | 'button'
  | 'placket'

const POLO_PARTS: Record<string, PoloPart> = {
  Front_FRONT_2234: 'front',
  Back_FRONT_2239: 'back',
  Upper_Left_FRONT_2219: 'upper',
  Upper_Right_FRONT_2209: 'upper',
  Lower_Left_FRONT_2224: 'lower',
  Lower_Right_FRONT_2214: 'lower',
  Pocket_FRONT_2244: 'pocket',
  Collar_FRONT_2229: 'collar',
  Button_FRONT_2249: 'button',
  PT_FABRIC_FRONT_2281: 'placket',
}

type BodyShaderUniforms = {
  bandsEnabled: { value: number }
  sidesEnabled: { value: number }
  minZ: { value: number }
  maxZ: { value: number }
  sideLimit: { value: number }
  upper: { value: THREE.Color }
  middle: { value: THREE.Color }
  lower: { value: THREE.Color }
  side: { value: THREE.Color }
}

function getPartColor(
  part: PoloPart,
  pattern: PoloPatternId,
  colors: DesignColors,
): string {
  switch (pattern) {
    case 'classic-solid':
      switch (part) {
        case 'front':
        case 'back':
        case 'upper':
        case 'lower':
        case 'pocket':
          return colors.poloFront
        case 'collar':
          return colors.poloCollar
        case 'button':
          return colors.poloButton
        case 'placket':
          return colors.poloPlacket
      }

    case 'two-tone':
      switch (part) {
        case 'front':
          return colors.poloFront
        case 'back':
          return colors.poloBack
        case 'upper':
          return colors.poloUpper
        case 'lower':
          return colors.poloLower
        case 'pocket':
          return colors.poloPocket
        case 'collar':
          return colors.poloCollar
        case 'button':
          return colors.poloButton
        case 'placket':
          return colors.poloPlacket
      }

    case 'contrast-panels':
      switch (part) {
        case 'front':
          return colors.poloFront
        case 'back':
          return colors.poloBack
        case 'upper':
        case 'lower':
          return colors.poloFront
        case 'pocket':
          return colors.poloPocket
        case 'collar':
          return colors.poloCollar
        case 'button':
          return colors.poloButton
        case 'placket':
          return colors.poloPlacket
      }

    case 'horizontal-blocks':
      switch (part) {
        case 'front':
          return colors.poloFront
        case 'back':
          return colors.poloBack
        case 'upper':
          return colors.poloUpper
        case 'lower':
          return colors.poloLower
        case 'pocket':
          return colors.poloPocket
        case 'collar':
          return colors.poloCollar
        case 'button':
          return colors.poloButton
        case 'placket':
          return colors.poloPlacket
      }
  }
}

function installBodyShader(
  material: THREE.Material,
  geometry: THREE.BufferGeometry,
): BodyShaderUniforms {
  const existing = material.userData.poloBodyUniforms as
    | BodyShaderUniforms
    | undefined

  if (existing) return existing

  geometry.computeBoundingBox()

  const bounds = geometry.boundingBox

  const maxAbsX = bounds
    ? Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x))
    : 1

  const uniforms: BodyShaderUniforms = {
    bandsEnabled: { value: 0 },
    sidesEnabled: { value: 0 },
    minZ: { value: bounds?.min.z ?? 0 },
    maxZ: { value: bounds?.max.z ?? 1 },
    sideLimit: { value: maxAbsX * 0.72 },
    upper: { value: new THREE.Color('#ffffff') },
    middle: { value: new THREE.Color('#ffffff') },
    lower: { value: new THREE.Color('#ffffff') },
    side: { value: new THREE.Color('#111111') },
  }

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPoloBandsEnabled = uniforms.bandsEnabled
    shader.uniforms.uPoloSidesEnabled = uniforms.sidesEnabled
    shader.uniforms.uPoloMinZ = uniforms.minZ
    shader.uniforms.uPoloMaxZ = uniforms.maxZ
    shader.uniforms.uPoloSideLimit = uniforms.sideLimit
    shader.uniforms.uPoloUpper = uniforms.upper
    shader.uniforms.uPoloMiddle = uniforms.middle
    shader.uniforms.uPoloLower = uniforms.lower
    shader.uniforms.uPoloSide = uniforms.side

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
       varying vec3 vPoloLocalPosition;`,
    )

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vPoloLocalPosition = position;`,
    )

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
       varying vec3 vPoloLocalPosition;

       uniform float uPoloBandsEnabled;
       uniform float uPoloSidesEnabled;
       uniform float uPoloMinZ;
       uniform float uPoloMaxZ;
       uniform float uPoloSideLimit;

       uniform vec3 uPoloUpper;
       uniform vec3 uPoloMiddle;
       uniform vec3 uPoloLower;
       uniform vec3 uPoloSide;`,
    )

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>

       if (uPoloBandsEnabled > 0.5) {
         float heightRange = max(uPoloMaxZ - uPoloMinZ, 0.0001);
         float progress = (vPoloLocalPosition.z - uPoloMinZ) / heightRange;

         if (progress >= 0.68) {
           diffuseColor.rgb = uPoloUpper;
         } else if (progress <= 0.35) {
           diffuseColor.rgb = uPoloLower;
         } else {
           diffuseColor.rgb = uPoloMiddle;
         }
       } else if (
         uPoloSidesEnabled > 0.5 &&
         abs(vPoloLocalPosition.x) >= uPoloSideLimit
       ) {
         diffuseColor.rgb = uPoloSide;
       }`,
    )
  }

  material.customProgramCacheKey = () => 'polo-body-shader-v2'
  material.userData.poloBodyUniforms = uniforms

  return uniforms
}

export default function PoloGLB() {
  const { scene } = useGLTF(MODEL_URL)

  const colors = useDesignStore((state) => state.colors)

  const poloPattern = useDesignStore(
    (state) => state.poloPattern ?? 'classic-solid',
  )

  const model = useMemo(() => {
    const clonedModel = scene.clone(true)

    clonedModel.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return

      const originalMaterials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]

      const clonedMaterials = originalMaterials.map(
        (material) => material.clone(),
      )

      mesh.material = Array.isArray(mesh.material)
        ? clonedMaterials
        : clonedMaterials[0]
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
    model.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return

      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]

      materials.forEach((material) => {
        const part =
          POLO_PARTS[mesh.name] ??
          POLO_PARTS[material.name]

        if (!part) return

        const isBody = part === 'front' || part === 'back'

        if (isBody) {
          const uniforms = installBodyShader(
            material,
            mesh.geometry,
          )

          uniforms.bandsEnabled.value =
            poloPattern === 'horizontal-blocks' ? 1 : 0

          uniforms.sidesEnabled.value =
            poloPattern === 'contrast-panels' ? 1 : 0

          uniforms.upper.value.set(colors.poloUpper)

          uniforms.middle.value.set(
            part === 'front'
              ? colors.poloFront
              : colors.poloBack,
          )

          uniforms.lower.value.set(colors.poloLower)

          uniforms.side.value.set(
            colors.poloSide ?? '#111111',
          )

          material.color.set(
            getPartColor(part, poloPattern, colors),
          )

          material.needsUpdate = true
          return
        }

        material.color.set(
          getPartColor(part, poloPattern, colors),
        )

        material.needsUpdate = true
      })
    })
  }, [model, colors, poloPattern])

  return <primitive object={model} />
}

useGLTF.preload(MODEL_URL)
