// 호차 번호(plate) + 작은 회색 실제 차량번호(가림 처리) — 없으면 생략
export default function Plate({ bus, id }) {
  if (!bus) return id ?? ''
  return (
    <>
      {bus.plate}
      {bus.vehicle_masked && <span className="vm">{bus.vehicle_masked}</span>}
    </>
  )
}

