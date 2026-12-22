import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { get, post } from '../api.js'
import Plate from '../components/Plate.jsx'
import { plateText } from '../components/plateText.js'

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD (로컬)
const EMPTY = { route_id: '', bus_id: '', driver_id: '', out_time: '', in_time: '' }

export default function Assignments() {
  const [routes, setRoutes] = useState([])
  const [buses, setBuses] = useState([])
  const [drivers, setDrivers] = useState([])
  const [rows, setRows] = useState([])
  const [searchParams] = useSearchParams()
  const [form, setForm] = useState(() => ({ ...EMPTY, driver_id: searchParams.get('driver') ?? '' }))
  const [conflicts, setConflicts] = useState([])
  const [checking, setChecking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const checkSeq = useRef(0)
  const timer = useRef(null)

  const date = today()
  const complete = Object.values(form).every(Boolean)

  const fetchRows = useCallback(
    () =>
      get('assignments', { date }).then((all) =>
        all.filter((a) => !a.date || String(a.date).startsWith(date)),
      ),
    [date],
  )

  useEffect(() => {
    Promise.all([get('routes'), get('buses'), get('drivers'), fetchRows()])
      .then(([r, b, d, a]) => {
        setRoutes(r)
        setBuses(b)
        setDrivers(d)
        setRows(a)
      })
      .catch((e) => setError(e.message))
  }, [fetchRows])

  useEffect(() => () => clearTimeout(timer.current), [])

  // 입력이 바뀌면 dryRun으로 충돌 미리보기 (400ms 디바운스, 늦게 온 이전 응답은 무시)
  function update(next) {
    setForm(next)
    setNotice('')
    setConflicts([])
    clearTimeout(timer.current)
    const seq = ++checkSeq.current
    if (!Object.values(next).every(Boolean)) {
      setChecking(false)
      return
    }
    setChecking(true)
    timer.current = setTimeout(() => {
      post('assignments', { ...next, date, dryRun: true })
        .then((r) => seq === checkSeq.current && setConflicts(r.conflicts || []))
        .catch((e) => seq === checkSeq.current && setConflicts([e.message]))
        .finally(() => seq === checkSeq.current && setChecking(false))
    }, 400)
  }

  const onChange = (e) => update({ ...form, [e.target.name]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const r = await post('assignments', { ...form, date })
      if (r.conflicts?.length) {
        setConflicts(r.conflicts)
      } else if (r.saved) {
        update(EMPTY)
        setNotice('저장되었습니다.')
        setRows(await fetchRows())
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const label = (list, idKey, id, key) =>
    list.find((x) => String(x[idKey]) === String(id))?.[key] ?? id

  return (
    <>
      <h1>오늘 배차 ({date})</h1>
      {error && <p className="error">{error}</p>}

      <table>
        <thead>
          <tr><th>노선</th><th>버스</th><th>기사</th><th>운행 시작</th><th>운행 종료</th></tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan="5" className="muted">배차 없음</td></tr>
          ) : (
            rows.map((a, i) => (
              <tr key={a.assign_id ?? i}>
                <td>{label(routes, 'route_id', a.route_id, 'route_no')}</td>
                <td><Plate bus={buses.find((b) => String(b.bus_id) === String(a.bus_id))} id={a.bus_id} /></td>
                <td>{label(drivers, 'driver_id', a.driver_id, 'name')}</td>
                <td>{a.out_time}</td>
                <td>{a.in_time}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <h2>배차 추가</h2>
      <form onSubmit={save}>
        <label>노선
          <select name="route_id" value={form.route_id} onChange={onChange}>
            <option value="">선택</option>
            {routes.map((r) => <option key={r.route_id} value={r.route_id}>{r.route_no}</option>)}
          </select>
        </label>
        <label>버스
          <select name="bus_id" value={form.bus_id} onChange={onChange}>
            <option value="">선택</option>
            {buses.map((b) => <option key={b.bus_id} value={b.bus_id}>{plateText(b)}</option>)}
          </select>
        </label>
        <label>기사
          <select name="driver_id" value={form.driver_id} onChange={onChange}>
            <option value="">선택</option>
            {drivers.map((d) => <option key={d.driver_id} value={d.driver_id}>{d.name}</option>)}
          </select>
        </label>
        <label>운행 시작
          <input type="time" name="out_time" value={form.out_time} onChange={onChange} />
        </label>
        <label>운행 종료
          <input type="time" name="in_time" value={form.in_time} onChange={onChange} />
        </label>
        <button disabled={!complete || checking || saving || conflicts.length > 0}>
          {saving ? '저장 중…' : '저장'}
        </button>
      </form>

      {checking && <p className="muted">충돌 검사 중…</p>}
      {conflicts.length > 0 && (
        <ul className="conflicts">
          {conflicts.map((c, i) => <li key={i}>{c}</li>)}
        </ul>
      )}
      {notice && <p className="ok">{notice}</p>}
    </>
  )
}
