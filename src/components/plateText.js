// <option>처럼 태그를 못 쓰는 곳용 텍스트: 호차 번호 · 가린 차량번호
export const plateText = (bus) =>
  bus.vehicle_masked ? `${bus.plate} · ${bus.vehicle_masked}` : bus.plate
