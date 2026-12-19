import TopNav from '../components/TopNav'
import VesselRegister from '../components/VesselRegister'

// 선박 정보 등록 (/register · 예전 /inspect 점검원)
// KOMSA 검사원 · 정비소가 선박 제원 · 엔진 · 장착 부품 · 교체 이력 입력 → Supabase
export default function RegisterView() {
  return (
    <div className="vt shop2 reg-page">
      <TopNav title="선박 정보 등록" />
      <VesselRegister org="komsa" orgName="KOMSA 제주지사" />
    </div>
  )
}
