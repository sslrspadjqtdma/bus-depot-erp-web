import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { get } from '../api.js'
import Plate from '../components/Plate.jsx'

// 지도(Map.jsx)와 같은 팔레트·순서
const COLORS = ['#d62728', '#1f77b4', '#2ca02c', '#ff7f0e', '#9467bd', '#17becf', '#e377c2', '#8c564b']
const REFRESH_MS = 60_000

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD (로컬)

const fetchAll = () => {
  const date = today()
  return Promise.all([
    get('assignments', { date }).then((all) =>
      all.filter((a) => !a.date || String(a.date).startsWith(date)),
    ),
    get('live'),
    get('buses'),
    get('parts'),
    get('routes'),
    get('alerts'),
    get('drivers'),
  ])
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = () =>
      fetchAll()
        .then(([assignments, live, buses, parts, routes, alerts, drivers]) => {
          setData({ assignments, live, buses, parts, routes, alerts, drivers })
          setError('')
        })
        .catch((e) => setError(e.message))
    load()
    const t = setInterval(load, REFRESH_MS)
    return () => clearInterval(t)
  }, [])

  if (!data) return error ? <p className="error">{error}</p> : <p>불러오는 중…</p>

  const { assignments, live, buses, parts, routes, alerts, drivers } = data
  const isLow = (p) => Number(p.stock) < Number(p.safety_stock)

  const active = assignments.filter((a) => a.status !== '취소')

  // 1. KPI
  const todayCount = active.length
  const erpLinked = live.filter((v) => v.bus_id).length
  const repairCount = buses.filter((b) => b.status === '정비중').length
  const lowCount = parts.filter(isLow).length

  // 2. 부품 재고 (안전재고 점선이 칸 안에 들어오도록 둘 중 큰 값 기준)
  const partMax = Math.max(1, ...parts.map((p) => Math.max(Number(p.stock), Number(p.safety_stock))))

  // 3. 노선별 운행 대수 (routes 순서, 운행 있는 노선만)
  const byRoute = {}
  for (const v of live) byRoute[v.route_id] = (byRoute[v.route_id] || 0) + 1
  const routeRows = routes
    .map((r, i) => ({ ...r, n: byRoute[r.route_id] || 0, color: COLORS[i % COLORS.length] }))
    .filter((r) => r.n > 0)
  const routeMax = Math.max(1, ...routeRows.map((r) => r.n))

  // 오늘 배차 현황
  const assignedIds = new Set(active.map((a) => String(a.driver_id)).filter(Boolean))
  const dAssigned = drivers.filter((d) => assignedIds.has(String(d.driver_id)))
  const dOff = drivers.filter((d) => !assignedIds.has(String(d.driver_id)) && d.duty_status === '휴무')
  const dIdle = drivers.filter((d) => !assignedIds.has(String(d.driver_id)) && d.duty_status !== '휴무')
  const dTotal = Math.max(1, drivers.length)
  const driverSegs = [
    { key: 'assigned', label: '배차', n: dAssigned.length },
    { key: 'idle', label: '미배치', n: dIdle.length },
    { key: 'off', label: '휴무', n: dOff.length },
  ]

  const find = (list, k, id) => list.find((x) => String(x[k]) === String(id))
  const busRows = [...buses]
    .sort((a, b) => String(a.plate).localeCompare(String(b.plate), 'ko', { numeric: true }))
    .map((b) => ({
      ...b,
      items: active
        .filter((a) => String(a.bus_id) === String(b.bus_id))
        .sort((x, y) => String(x.out_time).localeCompare(String(y.out_time))),
    }))

  return (
    <div className="dash">
      <h1>대시보드</h1>
      {error && <p className="error">{error}</p>}

      <div className="kpis">
        <div className="dash-card kpi">
          <div className="kpi-title">오늘 배차</div>
          <div className="kpi-num">{todayCount}</div>
        </div>
        <div className="dash-card kpi">
          <div className="kpi-title">운행 중</div>
          <div className="kpi-num">
            {live.length}
            <small>ERP 연결 {erpLinked}대</small>
          </div>
        </div>
        <div className="dash-card kpi">
          <div className="kpi-title">정비중</div>
          <div className="kpi-num">{repairCount}</div>
        </div>
        <div className="dash-card kpi">
          <div className="kpi-title">재고 부족</div>
          <div className={`kpi-num ${lowCount > 0 ? 'warn' : ''}`}>{lowCount}</div>
        </div>
      </div>

      <div className="dash-card">
        <h2>부품 재고</h2>
        <div className="vbars">
          {parts.map((p) => (
            <div className="vbar" key={p.part_id}>
              <div className="vbar-track">
                <div
                  className={`vbar-fill ${isLow(p) ? 'warn' : ''}`}
                  style={{ height: `${(Number(p.stock) / partMax) * 100}%` }}
                >
                  <span className="vbar-val">{p.stock}</span>
                </div>
                <div
                  className="vbar-safety"
                  style={{ bottom: `${(Number(p.safety_stock) / partMax) * 100}%` }}
                  title={`안전재고 ${p.safety_stock}`}
                />
              </div>
              <div className="vbar-label">{p.name}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="dash-card">
        <h2>노선별 운행 대수</h2>
        {routeRows.length === 0 ? (
          <p className="muted">운행 중인 버스 없음</p>
        ) : (
          routeRows.map((r) => (
            <div className="hbar" key={r.route_id}>
              <div className="hbar-label">{r.route_no}</div>
              <div className="hbar-track">
                <div
                  className="hbar-fill"
                  style={{ width: `${(r.n / routeMax) * 100}%`, background: r.color }}
                />
              </div>
              <div className="hbar-val">{r.n}</div>
            </div>
          ))
        )}
      </div>

      <div className="dash-card">
        <h2>오늘 배차 현황</h2>

        <h3 className="dash-sub">기사 현황</h3>
        <div className="ratio">
          {driverSegs.map((s) =>
            s.n > 0 ? (
              <div
                key={s.key}
                className={`ratio-seg ${s.key}`}
                style={{ width: `${(s.n / dTotal) * 100}%` }}
                title={`${s.label} ${s.n}명`}
              />
            ) : null,
          )}
        </div>
        <div className="ratio-legend">
          {driverSegs.map((s) => (
            <span key={s.key}>
              <i className={`ratio-dot ${s.key}`} /> {s.label} {s.n}명
            </span>
          ))}
        </div>

        <h3 className="dash-sub">차량별 배차</h3>
        <table className="dash-table">
          <thead>
            <tr><th>버스</th><th>상태</th><th>노선</th><th>기사</th><th>운행 시간</th></tr>
          </thead>
          <tbody>
            {busRows.map((b) => (
              <tr key={b.bus_id}>
                <td><Plate bus={b} /></td>
                <td>{b.status}</td>
                {b.items.length === 0 ? (
                  <td colSpan="3" className="muted">미배차</td>
                ) : (
                  <>
                    <td>{b.items.map((a) => <div key={a.assign_id}>{find(routes, 'route_id', a.route_id)?.route_no ?? a.route_id}</div>)}</td>
                    <td>{b.items.map((a) => <div key={a.assign_id}>{find(drivers, 'driver_id', a.driver_id)?.name ?? a.driver_id}</div>)}</td>
                    <td>{b.items.map((a) => <div key={a.assign_id}>{a.out_time}~{a.in_time}</div>)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        <h3 className="dash-sub">미배치 기사</h3>
        {dIdle.length === 0 ? (
          <p className="muted">없음</p>
        ) : (
          <div className="chips">
            {dIdle.map((d) => (
              <button
                key={d.driver_id}
                className="chip"
                onClick={() => navigate(`/assignments?driver=${encodeURIComponent(d.driver_id)}`)}
              >
                {d.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="dash-card">
        <h2>조치 목록</h2>
        {alerts.length === 0 ? (
          <p className="muted">조치할 항목 없음</p>
        ) : (
          alerts.map((a, i) => (
            <div className="action-row" key={i}>
              <span>{a.message}</span>
              <button className="dash-btn" onClick={() => navigate('/maintenance')}>정비·재고로</button>
            </div>
          ))
        )}
      </div>

      <p className="dash-note">
        호차 번호·배차·정비·재고는 가상 데이터, 위치는 대구 공공데이터(TAGO). 실제 차량번호는 가렸습니다.
      </p>
    </div>
  )
}
