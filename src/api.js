const BASE = import.meta.env.VITE_API_URL

async function parse(res) {
  const text = await res.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`JSON이 아닌 응답 (HTTP ${res.status})`)
  }
  if (data && data.error) throw new Error(data.error)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return data
}

export async function get(res, query = {}) {
  const qs = new URLSearchParams(query).toString()
  const r = await fetch(`${BASE}?path=${res}${qs ? `&${qs}` : ''}`)
  return parse(r)
}

export async function post(res, body) {
  const r = await fetch(`${BASE}?path=${res}`, {
    method: 'POST',
    // text/plain → simple request라 preflight 없음 (CORS 회피)
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  })
  return parse(r)
}
