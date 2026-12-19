import { useMemo } from 'react'
import { CatmullRomCurve3, Quaternion, Vector3 } from 'three'

const UP = new Vector3(0, 1, 0)

// 두 점을 잇는 원기둥 (축, 파이프 등). children 으로 material 을 넘깁니다.
// geometry 를 주면 원기둥 대신 그 모양(로컬 Y축 = from→to 방향)을 씁니다.
export function Rod({ from, to, radius, geometry, children, ...props }) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const dir = b.clone().sub(a)
    return {
      position: a.clone().add(b).multiplyScalar(0.5).toArray(),
      quaternion: new Quaternion().setFromUnitVectors(UP, dir.clone().normalize()),
      length: dir.length(),
    }
  }, [from, to])
  return (
    <mesh position={position} quaternion={quaternion} geometry={geometry} {...props}>
      {!geometry && <cylinderGeometry args={[radius, radius, length, 16]} />}
      {children}
    </mesh>
  )
}

// 여러 점을 부드럽게 잇는 호스
export function Hose({ points, radius = 0.025, color = '#2b2f36' }) {
  const curve = useMemo(() => new CatmullRomCurve3(points.map((p) => new Vector3(...p))), [points])
  return (
    <mesh>
      <tubeGeometry args={[curve, 32, radius, 8, false]} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
  )
}
