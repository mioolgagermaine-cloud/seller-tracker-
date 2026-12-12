import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { money } from '../utils'
import { Modal, Msg } from '../ui'

export default function Sell() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [pick, setPick] = useState(null)
  const [msg, setMsg] = useState(null)

  async function load() {
    const { data, error } = await supabase.from('product_stock').select('*').eq('is_active', true).order('name')
    if (error) setMsg({ ok: false, text: error.message })
    else setItems(data)
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const list = items.filter((i) => (i.name + ' ' + (i.category || '')).toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <Msg msg={msg} />
      <input className="input" placeholder="🔍 Search product..." value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ height: 12 }} />
      {loading && <p className="muted">Loading...</p>}
      {!loading && items.length === 0 && <p className="muted">No products yet. Add them in the Stock tab.</p>}
      {list.map((i) => (
        <button key={i.product_id} className="item" disabled={i.quantity_left <= 0}
          style={i.quantity_left <= 0 ? { opacity: 0.5 } : null}
          onClick={() => { setMsg(null); setPick(i) }}>
          <div className="row">
            <div>
              <div className="name">{i.name}</div>
              <div className="muted">{money(i.selling_price)}</div>
            </div>
            <div>
              <div className="qty">{i.quantity_left}</div>
              <span className={'badge ' + (i.quantity_left <= 0 ? 'out' : i.is_low ? 'low' : '')}>
                {i.quantity_left <= 0 ? 'Out' : i.is_low ? 'Low' : 'left'}
              </span>
            </div>
          </div>
        </button>
      ))}
      {pick && (
        <Modal title={pick.name} onClose={() => setPick(null)}>
          <SaleSheet item={pick} onDone={(t) => { setPick(null); setMsg({ ok: true, text: t }); load() }} />
        </Modal>
      )}
    </>
  )
}

function SaleSheet({ item, onDone }) {
  const [qty, setQty] = useState('1')
  const [price, setPrice] = useState(String(item.selling_price))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const n = Number(qty) || 0
  const p = Number(price) || 0
  const total = n * p
  const profit = n * (p - Number(item.buying_price))

  async function sell() {
    setErr('')
    if (n < 1) return setErr('Quantity must be at least 1.')
    if (n > item.quantity_left) return setErr(`Not enough stock. You only have ${item.quantity_left}.`)
    setBusy(true)
    const { error } = await supabase.rpc('record_sale', { p_product_id: item.product_id, p_quantity: n, p_price: p })
    setBusy(false)
    if (error) setErr(error.message)
    else onDone(`✅ Sold ${n} × ${item.name} for ${money(total)}. Profit ${money(profit)}.`)
  }

  return (
    <>
      <p className="muted">In stock: <b>{item.quantity_left}</b></p>
      <label>Quantity</label>
      <div className="stepper">
        <button type="button" onClick={() => setQty(String(Math.max(1, n - 1)))}>−</button>
        <input className="input" type="number" inputMode="numeric" min="1" value={qty} onChange={(e) => setQty(e.target.value)} />
        <button type="button" onClick={() => setQty(String(n + 1))}>+</button>
      </div>
      <label>Selling price each (change for a discount)</label>
      <input className="input" type="number" inputMode="decimal" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
      <div className="card" style={{ marginTop: 14, marginBottom: 0 }}>
        <div className="row"><span>Total</span><b>{money(total)}</b></div>
        <div className="row"><span>Profit</span><b className={profit >= 0 ? 'pos' : 'neg'}>{money(profit)}</b></div>
      </div>
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={busy} onClick={sell}>{busy ? 'Saving...' : '✅ Sold'}</button>
    </>
  )
}
