import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { get } from '../api.js'

const CENTER = [35.87, 128.6]
const COLORS = ['#d62728', '#1f77b4', '#2ca02c', '#ff7f0e', '#9467bd', '#17becf', '#e377c2', '#8c564b']
const REFRESH_MS = 60_000

export default function MapPage() {
  const [live, setLive] = useState([])
  const [routes, setRoutes] = useState([])
  const [buses, setBuses] = useState([])
  const [error, setError] = useState('')
  const [hidden, setHidden] = useState(() => new Set()) // 숨긴 route_id
  const [erpOnly, setErpOnly] = useState(false)

  useEffect(() => {
    get('routes').then(setRoutes).catch((e) => setError(e.message))
    get('buses').then(setBuses).catch((e) => setError(e.message))

    const load = () =>
      get('live')
        .then((d) => {
          setLive(d)
          setError('')
        })
        .catch((e) => setError(e.message))
    load()
    const t = setInterval(load, REFRESH_MS)
    return () => clearInterval(t)
  }, [])

  const routeIdx = (id) => routes.findIndex((r) => String(r.route_id) === String(id))
  const routeNo = (id) => routes[routeIdx(id)]?.route_no ?? id
  const colorOf = (id) => COLORS[Math.max(routeIdx(id), 0) % COLORS.length]

  const toggleRoute = (id) =>
    setHidden((h) => {
      const n = new Set(h)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  // ERP 필터까지 적용한 목록 (범례의 노선별 대수 기준)
  const candidates = live.filter(
    (v) => v.lat != null && v.lng != null && (!erpOnly || v.bus_id),
  )
  const visible = candidates.filter((v) => !hidden.has(String(v.route_id)))
  const countOf = (id) => candidates.filter((v) => String(v.route_id) === String(id)).length

  const collectedAt = live.reduce(
    (max, v) => (v.collected_at && v.collected_at > max ? v.collected_at : max),
    '',
  )

  return (
    <>
      <h1>지도</h1>
      <p>
        운행 <b>{visible.length}</b>대 · 수집 시각 {collectedAt || '-'}
        <label style={{ display: 'inline', marginLeft: 16 }}>
          <input type="checkbox" checked={erpOnly} onChange={(e) => setErpOnly(e.target.checked)} />
          {' '}ERP 연결 버스만
        </label>
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', marginBottom: 10 }}>
        {routes.map((r, i) => (
          <label key={r.route_id} style={{ display: 'inline', fontSize: 14 }}>
            <input
              type="checkbox"
              checked={!hidden.has(String(r.route_id))}
              onChange={() => toggleRoute(String(r.route_id))}
            />{' '}
            <span style={{ color: COLORS[i % COLORS.length] }}>●</span> {r.route_no}{' '}
            <span className="muted">({countOf(r.route_id)})</span>
          </label>
        ))}
      </div>
      {error && <p className="error">{error}</p>}

      <MapContainer center={CENTER} zoom={12} style={{ height: 520 }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {visible.map((v, i) => (
            <CircleMarker
              key={`${v.vehicle_masked}-${i}`}
              center={[Number(v.lat), Number(v.lng)]}
              radius={8}
              pathOptions={{
                color: v.bus_id ? '#111' : colorOf(v.route_id),
                weight: v.bus_id ? 4 : 1,
                fillColor: colorOf(v.route_id),
                fillOpacity: 0.85,
              }}
            >
              <Popup>
                <b>
                  {v.bus_id
                    ? buses.find((b) => String(b.bus_id) === String(v.bus_id))?.plate ?? v.bus_id
                    : '미연결 차량'}
                </b>
                <br />{v.vehicle_masked}
                <br />노선: {routeNo(v.route_id)}
                <br />정류소: {v.stop_name}
                <br />ERP 상태: {v.erp_status || '미연결'}
              </Popup>
            </CircleMarker>
          ))}
      </MapContainer>

      <p className="muted">위치는 대구 공공데이터(TAGO), 5분 간격 수집</p>
    </>
  )
}
