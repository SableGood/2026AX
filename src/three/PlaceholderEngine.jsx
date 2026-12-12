// Blender .glb 가 준비되기 전까지 쓰는 더미 큐브/원기둥.
// 메쉬 name 을 실제 .glb 와 똑같이 맞춰서, 나중에 파일만 바꾸면 같은 로직이 그대로 동작합니다.
export default function PlaceholderEngine() {
  return (
    <group>
      <mesh name="engine_body" position={[0, 0.2, 0]}>
        <boxGeometry args={[2.4, 1.6, 1.4]} />
        <meshStandardMaterial color="#8a9bb0" />
      </mesh>
      <mesh name="part_water_pump" position={[-0.6, 0.4, 0.4]}>
        <cylinderGeometry args={[0.3, 0.3, 0.4, 24]} />
        <meshStandardMaterial color="#4f8fd9" />
      </mesh>
      <mesh name="part_fuel_filter" position={[0.6, 0.1, 0.4]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.6, 24]} />
        <meshStandardMaterial color="#e0b23a" />
      </mesh>
      <mesh name="part_bilge_pump">
        <boxGeometry args={[0.5, 0.4, 0.5]} />
        <meshStandardMaterial color="#56b37a" />
      </mesh>
    </group>
  )
}
