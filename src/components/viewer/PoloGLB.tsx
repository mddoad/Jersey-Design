
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { useDesignStore } from '../../store/designStore'

const MODEL_URL = '/models/men/polo/scene.gltf'

const BODY_PARTS = [
  'Back_FRONT_2239',
  'Front_FRONT_2234',
  'PT_FABRIC_FRONT_2281',
  'Upper_Left_FRONT_2219',
  'Upper_Right_FRONT_2209',
  'Lower_Left_FRONT_2224',
  'Lower_Right_FRONT_2214',
  'Pocket_FRONT_2244',
]

const TRIM_PARTS = ['Collar_FRONT_2229']

export default function PoloGLB() {
  const { scene } = useGLTF(MODEL_URL)

  const primary = useDesignStore((s) => s.colors.primary)
  const secondary = useDesignStore((s) => s.colors.secondary)
  const trim = useDesignStore((s) => s.colors.trim)

  const model = useMemo(() => {
    const m = scene.clone(true)

    m.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return

      const originalMaterials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]

      const clonedMaterials = originalMaterials.map((original) => {
        const material = original.clone()

        if (BODY_PARTS.includes(original.name)) {
          material.color.set(primary)
        }

        if (TRIM_PARTS.includes(original.name)) {
          material.color.set(trim)
        }

        return material
      })

      mesh.material = Array.isArray(mesh.material)
        ? clonedMaterials
        : clonedMaterials[0]
    })

    // Center and normalize the Polo model.
    m.updateMatrixWorld(true)

    const box = new THREE.Box3().setFromObject(m)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())

    if (size.y > 0) {
      const scale = 8 / size.y
      m.scale.setScalar(scale)
      m.position.set(
        -center.x * scale,
        -center.y * scale,
        -center.z * scale,
      )
    }

    m.updateMatrixWorld(true)

    return m
  }, [scene])

  useEffect(() => {
    model.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return

      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material]

      materials.forEach((material) => {
        if (BODY_PARTS.includes(material.name)) {
          material.color.set(primary)
        }

        if (TRIM_PARTS.includes(material.name)) {
          material.color.set(trim)
        }
      })
    })
  }, [model, primary, secondary, trim])

  return <primitive object={model} />
}

useGLTF.preload(MODEL_URL)
