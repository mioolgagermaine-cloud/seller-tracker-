import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { money, dateTime } from '../utils'
import { Modal, Msg } from '../ui'

const one = (x) => (Array.isArray(x) ? x[0] : x)

export default function Return() {
  const [sales, setSales] = useState([])
  const [returns, setReturns] = useState([])
  const [pick, setPick] = useState(null)
  const [msg, setMsg] = useState(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    const s = await supabase.from('sales').select('*, products(name)').order('sold_at', { ascending: false }).limit(50)
    const r = await supabase.from('returns').select('*, sales(quantity, total_amount, products(name))').order('returned_at', { ascending: false }).limit(30)
    if (s.error) setMsg({ ok: false, text: s.error.message })
    else setSales(s.data)
    if (!r.error) setReturns(r.data)
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  return (
    <>
      <Msg msg={msg} />
      <h3>Recent sales</h3>
      {loading && <p className="muted">Loading...</p>}
      {!loading && sales.length === 0 && <p className="muted">No sales yet.</p>}
      {sales.map((s) => (
        <div className="item" key={s.id}>
          <div className="row">
            <div>
              <div className="name">{one(s.products)?.name}</div>
              <div className="muted" style={{ fontSize: '.85rem' }}>{dateTime(s.sold_at)} · {s.quantity} × {money(s.unit_selling_price)}</div>
              <div>Total {money(s.total_amount)} · Profit {money(s.profit)}</div>
            </div>
            {s.status === 'returned'
              ? <span className="badge ret">Returned</span>
              : <button className="btn btn-sm btn-red" onClick={() => { setMsg(null); setPick(s) }}>↩️ Return</button>}
          </div>
        </div>
      ))}

      <h3>Return records</h3>
      {returns.length === 0 && <p className="muted">No returns yet.</p>}
      {returns.map((r) => {
        const s = one(r.sales)
        return (
          <div className="item" key={r.id}>
            <div className="name">{one(s?.products)?.name} × {s?.quantity}</div>
            <div className="muted" style={{ fontSize: '.85rem' }}>{dateTime(r.returned_at)}</div>
            <div>Reason: {r.reason || '—'}</div>
          </div>
        )
      })}

      {pick && (
        <Modal title="Return this sale?" onClose={() => setPick(null)}>
          <ReturnForm sale={pick} name={one(pick.products)?.name}
            onDone={(t) => { setPick(null); setMsg({ ok: true, text: t }); load() }} />
        </Modal>
      )}
    </>
  )
}

function ReturnForm({ sale, name, onDone }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function go() {
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('return_sale', { p_sale_id: sale.id, p_reason: reason || null })
    setBusy(false)
    if (error) setErr(error.message)
    else onDone('✅ Returned. Stock is back and the income and profit are removed.')
  }

  return (
    <>
      <p><b>{name}</b> × {sale.quantity} · {money(sale.total_amount)}</p>
      <label>Reason</label>
      <input className="input" placeholder="e.g. Wrong size, customer changed mind" value={reason} onChange={(e) => setReason(e.target.value)} />
      {err && <div className="error">{err}</div>}
      <button className="btn btn-red" disabled={busy} onClick={go}>{busy ? 'Saving...' : 'Confirm return'}</button>
    </>
  )
}
