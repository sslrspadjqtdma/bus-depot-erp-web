import { useEffect, useState } from 'react'
import { get, post } from '../api.js'
import Plate from '../components/Plate.jsx'

const fetchAll = () => Promise.all([get('slots'), get('buses')])

export default function Parking() {
  const [slots, setSlots] = useState([])
  const [buses, setBuses] = useState([])
  const [plan, setPlan] = useState(null) // dryRun 결과의 plan
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const apply = ([s, b]) => {
    setSlots(s)
    setBuses(b)
  }

  useEffect(() => {
    fetchAll().then(apply).catch((e) => setError(e.message))
  }, [])

  const busOf = (id) => buses.find((b) => String(b.bus_id) === String(id))
  const plateOf = (id) => (id ? <Plate bus={busOf(id)} id={id} /> : '빈칸')

  // slot_id → 바뀌는 plan 항목
  const changes = {}
  for (const p of plan ?? []) {
    if (String(p.before ?? '') !== String(p.bus_id ?? '')) changes[p.slot_id] = p
  }
  const changedList = Object.values(changes)

  const zones = [...new Set(slots.map((s) => s.zone))].sort((a, b) =>
    String(a).localeCompare(String(b), 'ko', { numeric: true }),
  )

  async function preview() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const r = await post('slots/arrange', { dryRun: true })
      setPlan(r.plan || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function applyPlan() {
    setBusy(true)
    setError('')
    try {
      const r = await post('slots/arrange', {})
      setPlan(null)
      setNotice(`${r.changed}칸 변경됨`)
      apply(await fetchAll())
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1>주차장</h1>
      {error && <p className="error">{error}</p>}

      <div className="park-actions">
        <button disabled={busy} onClick={preview}>자동 배치 미리보기</button>
        {plan && (
          <>
            <button disabled={busy || changedList.length === 0} onClick={applyPlan}>적용</button>
            <button className="secondary" disabled={busy} onClick={() => setPlan(null)}>취소</button>
          </>
        )}
        {notice && <span className="ok">{notice}</span>}
      </div>

      <div className="yard">
        {zones.map((zone) => (
          <div className="zone" key={zone}>
            <div className="exit">출구</div>
            <div className="zone-name">{zone}</div>
            {slots
              .filter((s) => s.zone === zone)
              .sort((a, b) => Number(a.exit_order) - Number(b.exit_order))
              .map((s) => {
                const ch = changes[s.slot_id]
                const bus = busOf(s.bus_id)
                const cls = [
                  'slot',
                  !s.bus_id && 'empty',
                  bus?.status === '정비중' && 'repair',
                  ch && 'changed',
                ].filter(Boolean).join(' ')
                return (
                  <div className={cls} key={s.slot_id} title={s.slot_id}>
                    <div className="order">{s.exit_order}</div>
                    {ch ? (
                      <div className="plate">{plateOf(ch.before)} → {plateOf(ch.bus_id)}</div>
                    ) : (
                      <>
                        <div className="plate">{s.bus_id ? plateOf(s.bus_id) : ''}</div>
                        <div className="status">{bus?.status}</div>
                      </>
                    )}
                  </div>
                )
              })}
          </div>
        ))}
      </div>

      {plan && (
        <>
          <h2>변경 사유 ({changedList.length}칸)</h2>
          {changedList.length === 0 ? (
            <p className="muted">바뀌는 칸 없음</p>
          ) : (
            <ul>
              {changedList.map((p) => (
                <li key={p.slot_id}>
                  {p.zone}-{p.exit_order}: {plateOf(p.before)} → {plateOf(p.bus_id)} — {String(p.reason ?? '').replace(/^출고\s*(?=\d)/, '첫 운행 ')}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
