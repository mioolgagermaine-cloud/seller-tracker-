import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { money, today } from '../utils'
import { Msg } from '../ui'

const TYPES = [
  { id: 'income', label: 'Income' },
  { id: 'expense', label: 'Expense' },
  { id: 'saving', label: 'Saving' },
  { id: 'investment', label: 'Invest' },
]
const SUGGEST = {
  income: ['Phone commission', 'Salary', 'Other income'],
  expense: ['Transport', 'Airtime', 'Food', 'Rent', 'Other'],
  saving: ['Savings'],
  investment: ['Investment'],
}

export default function Money() {
  const [sum, setSum] = useState(null)
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState(null)
  const [f, setF] = useState({ type: 'income', amount: '', category: '', date: today(), note: '', scope: 'business' })
  const [busy, setBusy] = useState(false)

  async function load() {
    const s = await supabase.from('money_summary').select('*').maybeSingle()
    const l = await supabase.from('money_ledger').select('*')
      .order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(25)
    if (s.error) setMsg({ ok: false, text: s.error.message })
    setSum(s.data || { balance: 0, total_saved: 0, total_invested: 0, real_money: 0 })
    setRows(l.data || [])
  }
  useEffect(() => { load() }, [])

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const { error } = await supabase.from('transactions').insert({
      type: f.type, amount: Number(f.amount), category: f.category.trim() || null,
      entry_date: f.date, note: f.note.trim() || null, scope: f.scope,
    })
    setBusy(false)
    if (error) return setMsg({ ok: false, text: error.message })
    setMsg({ ok: true, text: '✅ Saved' })
    setF({ ...f, amount: '', note: '', category: '' })
    load()
  }

  async function del(id) {
    if (!window.confirm('Delete this entry?')) return
    const { error } = await supabase.from('transactions').delete().eq('id', id)
    if (error) setMsg({ ok: false, text: error.message })
    else load()
  }

  const s = sum || {}
  return (
    <>
      <div className="grid2">
        <div className="stat"><div className="l">Current balance</div><div className="v">{money(s.balance)}</div></div>
        <div className="stat"><div className="l">Total saved</div><div className="v">{money(s.total_saved)}</div></div>
        <div className="stat"><div className="l">Total invested</div><div className="v">{money(s.total_invested)}</div></div>
        <div className="stat"><div className="l">Real money I own</div><div className="v pos">{money(s.real_money)}</div></div>
      </div>
      <p className="muted" style={{ fontSize: '.85rem' }}>
        Balance = income − expenses − saved − invested. Real money = balance + saved + invested. All calculated from your records.
      </p>

      <form className="card" onSubmit={save}>
        <h2>Add entry</h2>
        <div className="seg">
          {TYPES.map((t) => (
            <button type="button" key={t.id} className={f.type === t.id ? 'on' : ''} onClick={() => setF({ ...f, type: t.id })}>{t.label}</button>
          ))}
        </div>
        <label>Amount (RWF)</label>
        <input className="input" type="number" inputMode="decimal" required min="1" value={f.amount} onChange={set('amount')} />
        <label>Category</label>
        <input className="input" list="mcats" value={f.category} onChange={set('category')} />
        <datalist id="mcats">{SUGGEST[f.type].map((c) => <option key={c} value={c} />)}</datalist>
        <label>Date</label>
        <input className="input" type="date" required value={f.date} onChange={set('date')} />
        <label>Business or Personal</label>
        <div className="seg">
          <button type="button" className={f.scope === 'business' ? 'on' : ''} onClick={() => setF({ ...f, scope: 'business' })}>Business</button>
          <button type="button" className={f.scope === 'personal' ? 'on' : ''} onClick={() => setF({ ...f, scope: 'personal' })}>Personal</button>
        </div>
        <label>Note</label>
        <input className="input" value={f.note} onChange={set('note')} />
        <Msg msg={msg} />
        <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save entry'}</button>
      </form>

      <h3>Latest entries</h3>
      {rows.length === 0 && <p className="muted">Nothing yet.</p>}
      {rows.map((r) => (
        <div className="item" key={r.source + r.id}>
          <div className="row">
            <div>
              <div className="name">{r.category || r.type}</div>
              <div className="muted" style={{ fontSize: '.85rem' }}>{r.entry_date} · {r.scope} · {r.note || r.type}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <b className={r.type === 'income' ? 'pos' : 'neg'}>{r.type === 'income' ? '+' : '−'}{money(r.amount)}</b>
              <div className="muted" style={{ fontSize: '.75rem' }}>{r.type}</div>
              {r.source === 'manual' && (
                <button className="link-btn" style={{ background: '#e5e7eb', color: '#111', marginTop: 4 }} onClick={() => del(r.id)}>Delete</button>
              )}
            </div>
          </div>
        </div>
      ))}
    </>
  )
}
