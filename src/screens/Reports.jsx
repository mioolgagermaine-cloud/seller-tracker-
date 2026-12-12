import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { money, ymd, today, weekStart, monthStart, sum } from '../utils'

export default function Reports() {
  const [tab, setTab] = useState('dash')
  return (
    <>
      <div className="seg">
        <button className={tab === 'dash' ? 'on' : ''} onClick={() => setTab('dash')}>Dashboard</button>
        <button className={tab === 'hist' ? 'on' : ''} onClick={() => setTab('hist')}>History</button>
      </div>
      {tab === 'dash' ? <Dashboard /> : <History />}
    </>
  )
}

function Dashboard() {
  const [d, setD] = useState(null)
  const [period, setPeriod] = useState('today')

  useEffect(() => {
    (async () => {
      const [s, l, p] = await Promise.all([
        supabase.from('sales').select('quantity,total_amount,profit,sold_at,products(name)')
          .eq('status', 'completed').order('sold_at', { ascending: false }).limit(1000),
        supabase.from('money_ledger').select('type,amount,entry_date').order('entry_date', { ascending: false }).limit(1000),
        supabase.from('product_stock').select('*').eq('is_active', true).eq('is_low', true).order('quantity_left'),
      ])
      setD({ sales: s.data || [], ledger: l.data || [], low: p.data || [], error: (s.error || l.error || p.error)?.message })
    })()
  }, [])

  if (!d) return <p className="muted">Loading...</p>
  if (d.error) return <div className="error">{d.error}</div>

  const start = period === 'today' ? today() : period === 'week' ? weekStart() : monthStart()
  const ss = d.sales.filter((x) => ymd(x.sold_at) >= start)
  const led = d.ledger.filter((x) => x.entry_date >= start)
  const by = (t) => sum(led.filter((x) => x.type === t), 'amount')
  const expenses = by('expense')
  const net = by('income') - expenses - by('saving') - by('investment')

  const days = [...Array(7)].map((_, i) => {
    const dt = new Date(Date.now() - (6 - i) * 86400000)
    const key = ymd(dt)
    return {
      label: dt.toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2),
      value: sum(d.sales.filter((x) => ymd(x.sold_at) === key), 'total_amount'),
    }
  })
  const maxDay = Math.max(1, ...days.map((x) => x.value))
  const short = (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : v > 0 ? String(Math.round(v)) : '')

  const month = d.sales.filter((x) => ymd(x.sold_at) >= monthStart())
  const map = {}
  month.forEach((x) => {
    const p = Array.isArray(x.products) ? x.products[0] : x.products
    const n = p?.name || 'Unknown'
    map[n] = (map[n] || 0) + x.quantity
  })
  const best = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const maxBest = Math.max(1, ...best.map((b) => b[1]))

  const mled = d.ledger.filter((x) => x.entry_date >= monthStart())
  const mInc = sum(mled.filter((x) => x.type === 'income'), 'amount')
  const mExp = sum(mled.filter((x) => x.type === 'expense'), 'amount')
  const mMax = Math.max(1, mInc, mExp)

  return (
    <>
      <div className="seg">
        {[['today', 'Today'], ['week', 'This week'], ['month', 'This month']].map(([id, label]) => (
          <button key={id} className={period === id ? 'on' : ''} onClick={() => setPeriod(id)}>{label}</button>
        ))}
      </div>
      <div className="grid2">
        <div className="stat"><div className="l">Sales</div><div className="v">{money(sum(ss, 'total_amount'))}</div></div>
        <div className="stat"><div className="l">Profit</div><div className="v pos">{money(sum(ss, 'profit'))}</div></div>
        <div className="stat"><div className="l">Expenses</div><div className="v neg">{money(expenses)}</div></div>
        <div className="stat"><div className="l">Balance (this period)</div><div className={'v ' + (net >= 0 ? 'pos' : 'neg')}>{money(net)}</div></div>
      </div>

      <div className="card">
        <h2>Sales, last 7 days</h2>
        <div className="bars">
          {days.map((x, i) => (
            <div className="bar-col" key={i}>
              <div className="bar-val">{short(x.value)}</div>
              <div className="bar" style={{ height: (x.value / maxDay) * 100 + '%' }} />
              <div className="bar-lbl">{x.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Income vs expenses (this month)</h2>
        <div className="row"><span>Income</span><b>{money(mInc)}</b></div>
        <div className="hbar"><div style={{ width: (mInc / mMax) * 100 + '%' }} /></div>
        <div className="row" style={{ marginTop: 12 }}><span>Expenses</span><b>{money(mExp)}</b></div>
        <div className="hbar red"><div style={{ width: (mExp / mMax) * 100 + '%' }} /></div>
      </div>

      <div className="card">
        <h2>Best sellers (this month)</h2>
        {best.length === 0 && <p className="muted">No sales this month yet.</p>}
        {best.map(([name, n]) => (
          <div key={name} style={{ marginBottom: 12 }}>
            <div className="row"><span>{name}</span><b>{n} sold</b></div>
            <div className="hbar"><div style={{ width: (n / maxBest) * 100 + '%' }} /></div>
          </div>
        ))}
      </div>

      <div className="card">
        <h2>⚠️ Low stock</h2>
        {d.low.length === 0 && <p className="muted">All products are fine.</p>}
        {d.low.map((p) => (
          <div className="row" key={p.product_id} style={{ marginBottom: 8 }}>
            <span>{p.name}</span>
            <span className={'badge ' + (p.quantity_left <= 0 ? 'out' : 'low')}>{p.quantity_left} left</span>
          </div>
        ))}
      </div>
    </>
  )
}

function History() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [scope, setScope] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  useEffect(() => {
    supabase.from('money_ledger').select('*')
      .order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(1000)
      .then(({ data }) => { setRows(data || []); setLoading(false) })
  }, [])

  const shown = rows.filter((r) => {
    if (type !== 'all' && r.type !== type) return false
    if (scope !== 'all' && r.scope !== scope) return false
    if (from && r.entry_date < from) return false
    if (to && r.entry_date > to) return false
    if (q && !((r.note || '') + ' ' + (r.category || '')).toLowerCase().includes(q.toLowerCase())) return false
    return true
  })

  return (
    <>
      <input className="input" placeholder="🔍 Search notes or category..." value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid2" style={{ marginTop: 10 }}>
        <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
          <option value="saving">Saving</option>
          <option value="investment">Investment</option>
        </select>
        <select className="input" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="all">Business + Personal</option>
          <option value="business">Business</option>
          <option value="personal">Personal</option>
        </select>
        <div><label style={{ marginTop: 0 }}>From</label><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label style={{ marginTop: 0 }}>To</label><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>
      <p className="muted">{loading ? 'Loading...' : shown.length + ' entries'}</p>
      {shown.slice(0, 200).map((r) => (
        <div className="item" key={r.source + r.id}>
          <div className="row">
            <div>
              <div className="name">{r.category || r.type}</div>
              <div className="muted" style={{ fontSize: '.85rem' }}>{r.entry_date} · {r.scope} · {r.note || r.type}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <b className={r.type === 'income' ? 'pos' : 'neg'}>{r.type === 'income' ? '+' : '−'}{money(r.amount)}</b>
              <div className="muted" style={{ fontSize: '.75rem' }}>{r.type}</div>
            </div>
          </div>
        </div>
      ))}
    </>
  )
}
