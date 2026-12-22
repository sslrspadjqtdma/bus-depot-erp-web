import { useEffect, useState } from 'react'
import { get, post } from '../api.js'
import Plate from '../components/Plate.jsx'
import { plateText } from '../components/plateText.js'

const fetchAll = () =>
  Promise.all([get('maintenance'), get('parts'), get('stock_moves'), get('buses')])

const fmtErr = (e) => (typeof e === 'string' ? e : JSON.stringify(e))

export default function Maintenance() {
  const [maint, setMaint] = useState([])
  const [parts, setParts] = useState([])
  const [moves, setMoves] = useState([])
  const [buses, setBuses] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [form, setForm] = useState({ bus_id: '', description: '' })
  const [inQty, setInQty] = useState({}) // part_id → 입고 수량
  const [modal, setModal] = useState(null) // { maint_id, lines, errors }

  const apply = ([m, p, s, b]) => {
    setMaint(m)
    setParts(p)
    setMoves(s)
    setBuses(b)
  }
  const reload = () => fetchAll().then(apply)

  useEffect(() => {
    fetchAll().then(apply).catch((e) => setError(e.message))
  }, [])

  // 작업 실행 → 성공하면 목록 다시 불러오기
  async function run(fn) {
    setBusy(true)
    setError('')
    try {
      await fn()
      await reload()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const plateOf = (id) => <Plate bus={buses.find((b) => String(b.bus_id) === String(id))} id={id} />
  const partName = (id) => parts.find((p) => String(p.part_id) === String(id))?.name ?? id

  function addMaint(e) {
    e.preventDefault()
    run(async () => {
      await post('maintenance', form)
      setForm({ bus_id: '', description: '' })
    })
  }

  function receive(part_id) {
    const qty = Number(inQty[part_id])
    if (!(qty > 0)) return
    run(async () => {
      await post('stock_moves', { part_id, type: '입고', qty })
      setInQty((q) => ({ ...q, [part_id]: '' }))
    })
  }

  // ── 완료 모달 ──
  const openModal = (maint_id) =>
    setModal({ maint_id, lines: [{ part_id: '', qty: 1 }], errors: [] })
  const setLine = (i, k, v) =>
    setModal((m) => ({ ...m, lines: m.lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }))
  const addLine = () =>
    setModal((m) => ({ ...m, lines: [...m.lines, { part_id: '', qty: 1 }] }))
  const removeLine = (i) =>
    setModal((m) => ({ ...m, lines: m.lines.filter((_, j) => j !== i) }))

  async function complete() {
    const used = modal.lines
      .filter((l) => l.part_id && Number(l.qty) > 0)
      .map((l) => ({ part_id: l.part_id, qty: Number(l.qty) }))
    setBusy(true)
    try {
      const r = await post(`maintenance/${modal.maint_id}/complete`, { parts: used })
      if (r.saved) await reload()
      if (r.errors?.length) setModal((m) => ({ ...m, errors: r.errors }))
      else if (r.saved) setModal(null)
    } catch (e) {
      setModal((m) => ({ ...m, errors: [e.message] }))
    } finally {
      setBusy(false)
    }
  }

  const recentMoves = [...moves]
    .sort((a, b) => String(b.moved_at).localeCompare(String(a.moved_at)))
    .slice(0, 10)

  return (
    <>
      <h1>정비·재고</h1>
      {error && <p className="error">{error}</p>}

      {/* 1. 정비 */}
      <h2>정비</h2>
      <form onSubmit={addMaint}>
        <label>버스
          <select value={form.bus_id} onChange={(e) => setForm({ ...form, bus_id: e.target.value })}>
            <option value="">선택</option>
            {buses.map((b) => <option key={b.bus_id} value={b.bus_id}>{plateText(b)}</option>)}
          </select>
        </label>
        <label>내용
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <button disabled={busy || !form.bus_id || !form.description.trim()}>등록</button>
      </form>
      <table>
        <thead>
          <tr><th>버스</th><th>내용</th><th>상태</th><th>완료일</th><th></th></tr>
        </thead>
        <tbody>
          {maint.length === 0 ? (
            <tr><td colSpan="5" className="muted">정비 없음</td></tr>
          ) : (
            maint.map((m) => (
              <tr key={m.maint_id}>
                <td>{plateOf(m.bus_id)}</td>
                <td>{m.description}</td>
                <td>{m.status}</td>
                <td>{m.done_date}</td>
                <td>
                  {m.status === '진행중' && (
                    <button disabled={busy} onClick={() => openModal(m.maint_id)}>완료</button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* 2. 부품 재고 */}
      <h2>부품 재고</h2>
      <table>
        <thead>
          <tr><th>부품</th><th>재고</th><th>안전재고</th><th>단가</th><th>입고</th></tr>
        </thead>
        <tbody>
          {parts.map((p) => (
            <tr key={p.part_id} className={Number(p.stock) < Number(p.safety_stock) ? 'low' : ''}>
              <td>{p.name}</td>
              <td>{p.stock}</td>
              <td>{p.safety_stock}</td>
              <td>{Number(p.unit_price).toLocaleString()}</td>
              <td>
                <input
                  type="number" min="1" className="qty"
                  value={inQty[p.part_id] ?? ''}
                  onChange={(e) => setInQty({ ...inQty, [p.part_id]: e.target.value })}
                />
                <button disabled={busy || !(Number(inQty[p.part_id]) > 0)} onClick={() => receive(p.part_id)}>
                  입고
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 3. 최근 입출고 */}
      <h2>최근 입출고</h2>
      <table>
        <thead>
          <tr><th>일시</th><th>부품</th><th>구분</th><th>수량</th><th>정비</th></tr>
        </thead>
        <tbody>
          {recentMoves.map((s) => (
            <tr key={s.move_id}>
              <td>{s.moved_at}</td>
              <td>{partName(s.part_id)}</td>
              <td>{s.type}</td>
              <td>{s.qty}</td>
              <td>{s.maint_id}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {modal && (
        <div className="backdrop">
          <div className="modal">
            <h2>정비 완료 — 사용 부품</h2>
            {modal.lines.map((l, i) => (
              <div className="line" key={i}>
                <select value={l.part_id} onChange={(e) => setLine(i, 'part_id', e.target.value)}>
                  <option value="">부품 선택</option>
                  {parts.map((p) => (
                    <option key={p.part_id} value={p.part_id}>{p.name} (재고 {p.stock})</option>
                  ))}
                </select>
                <input
                  type="number" min="1" className="qty"
                  value={l.qty} onChange={(e) => setLine(i, 'qty', e.target.value)}
                />
                <button type="button" className="secondary" onClick={() => removeLine(i)}>삭제</button>
              </div>
            ))}
            <button type="button" className="secondary" onClick={addLine}>+ 줄 추가</button>
            {modal.errors.length > 0 && (
              <ul className="conflicts">
                {modal.errors.map((e, i) => <li key={i}>{fmtErr(e)}</li>)}
              </ul>
            )}
            <div className="actions">
              <button type="button" className="secondary" onClick={() => setModal(null)}>닫기</button>
              <button type="button" disabled={busy} onClick={complete}>완료 처리</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
