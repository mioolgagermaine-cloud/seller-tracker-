import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { money } from '../utils'
import { Modal, Msg } from '../ui'

export default function Stock() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('list')
  const [modal, setModal] = useState(null)
  const [msg, setMsg] = useState(null)
  const [q, setQ] = useState('')

  async function load() {
    const { data, error } = await supabase.from('product_stock').select('*').eq('is_active', true).order('name')
    if (error) setMsg({ ok: false, text: error.message })
    else setItems(data)
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  function done(text) { setModal(null); setMsg({ ok: true, text }); load() }

  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))]
  const list = items.filter((i) => (i.name + ' ' + (i.category || '')).toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <div className="seg">
        <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>Products</button>
        <button className={view === 'check' ? 'on' : ''} onClick={() => setView('check')}>Stock check</button>
      </div>
      <Msg msg={msg} />

      {view === 'list' && (
        <>
          <button className="btn" style={{ marginTop: 0 }} onClick={() => { setMsg(null); setModal({ type: 'add' }) }}>➕ Add new product</button>
          <div style={{ height: 14 }} />
          <input className="input" placeholder="🔍 Search product..." value={q} onChange={(e) => setQ(e.target.value)} />
          <div style={{ height: 12 }} />
          {loading && <p className="muted">Loading...</p>}
          {!loading && list.length === 0 && <p className="muted">No products yet. Tap “Add new product”.</p>}
          {list.map((i) => (
            <div className="item" key={i.product_id}>
              <div className="row">
                <div>
                  <div className="name">{i.name}</div>
                  <div className="muted" style={{ fontSize: '.85rem' }}>
                    {i.category || 'No category'} · Buy {money(i.buying_price)} · Sell {money(i.selling_price)}
                  </div>
                </div>
                <div>
                  <div className="qty">{i.quantity_left}</div>
                  <span className={'badge ' + (i.quantity_left <= 0 ? 'out' : i.is_low ? 'low' : '')}>
                    {i.quantity_left <= 0 ? 'Out of stock' : i.is_low ? 'Low stock' : 'OK'}
                  </span>
                </div>
              </div>
              <div className="btns">
                <button className="btn btn-sm" onClick={() => { setMsg(null); setModal({ type: 'restock', item: i }) }}>➕ Add stock</button>
                <button className="btn btn-sm btn-light" onClick={() => { setMsg(null); setModal({ type: 'edit', item: i }) }}>✏️ Edit</button>
              </div>
            </div>
          ))}
        </>
      )}

      {view === 'check' && <Check items={items} onDone={(t) => { setMsg({ ok: true, text: t }); load() }} />}

      {modal?.type === 'add' && (
        <Modal title="New product" onClose={() => setModal(null)}><AddProduct categories={categories} onDone={done} /></Modal>
      )}
      {modal?.type === 'restock' && (
        <Modal title={'Add stock: ' + modal.item.name} onClose={() => setModal(null)}><Restock item={modal.item} onDone={done} /></Modal>
      )}
      {modal?.type === 'edit' && (
        <Modal title="Edit product" onClose={() => setModal(null)}><Edit item={modal.item} categories={categories} onDone={done} /></Modal>
      )}
    </>
  )
}

function AddProduct({ onDone, categories }) {
  const [f, setF] = useState({ name: '', category: '', buying: '', selling: '', limit: '5', qty: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { data, error } = await supabase.from('products').insert({
      name: f.name.trim(), category: f.category.trim() || null,
      buying_price: Number(f.buying) || 0, selling_price: Number(f.selling) || 0,
      low_stock_limit: Number(f.limit) || 0,
    }).select().single()
    if (error) { setErr(error.message); setBusy(false); return }
    if (Number(f.qty) > 0) {
      const r = await supabase.rpc('add_stock', { p_product_id: data.id, p_quantity: Number(f.qty), p_unit_cost: null, p_note: 'First stock' })
      if (r.error) { setErr('Product saved, but adding stock failed: ' + r.error.message); setBusy(false); return }
    }
    setBusy(false)
    onDone('✅ Product added')
  }

  return (
    <form onSubmit={save}>
      <label>Name</label>
      <input className="input" required placeholder="Screen protector - iPhone 13" value={f.name} onChange={set('name')} />
      <label>Category</label>
      <input className="input" list="cats" placeholder="Screen protector" value={f.category} onChange={set('category')} />
      <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <label>Buying price (RWF)</label>
      <input className="input" type="number" inputMode="decimal" required min="0" value={f.buying} onChange={set('buying')} />
      <label>Selling price (RWF)</label>
      <input className="input" type="number" inputMode="decimal" required min="0" value={f.selling} onChange={set('selling')} />
      <label>Warn me when stock is at or below</label>
      <input className="input" type="number" inputMode="numeric" min="0" value={f.limit} onChange={set('limit')} />
      <label>How many do you have now? (optional)</label>
      <input className="input" type="number" inputMode="numeric" min="0" value={f.qty} onChange={set('qty')} />
      <p className="muted" style={{ fontSize: '.85rem' }}>This is recorded as a restock expense.</p>
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save product'}</button>
    </form>
  )
}

function Restock({ item, onDone }) {
  const [qty, setQty] = useState('')
  const [cost, setCost] = useState(String(item.buying_price))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const total = (Number(qty) || 0) * (Number(cost) || 0)

  async function save(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('add_stock', {
      p_product_id: item.product_id, p_quantity: Number(qty), p_unit_cost: Number(cost), p_note: note || null,
    })
    setBusy(false)
    if (error) setErr(error.message)
    else onDone('✅ Stock added. Expense recorded: ' + money(total))
  }

  return (
    <form onSubmit={save}>
      <p className="muted">Now in stock: <b>{item.quantity_left}</b></p>
      <label>How many did you buy?</label>
      <input className="input" type="number" inputMode="numeric" required min="1" value={qty} onChange={(e) => setQty(e.target.value)} />
      <label>Buying price each (RWF)</label>
      <input className="input" type="number" inputMode="decimal" required min="0" value={cost} onChange={(e) => setCost(e.target.value)} />
      <label>Note (optional)</label>
      <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      <p><b>Expense: {money(total)}</b></p>
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Add stock'}</button>
    </form>
  )
}

function Edit({ item, categories, onDone }) {
  const [f, setF] = useState({
    name: item.name, category: item.category || '', buying: String(item.buying_price),
    selling: String(item.selling_price), limit: String(item.low_stock_limit),
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { error } = await supabase.from('products').update({
      name: f.name.trim(), category: f.category.trim() || null,
      buying_price: Number(f.buying) || 0, selling_price: Number(f.selling) || 0,
      low_stock_limit: Number(f.limit) || 0,
    }).eq('id', item.product_id)
    setBusy(false)
    if (error) setErr(error.message)
    else onDone('✅ Product updated')
  }

  async function hide() {
    if (!window.confirm('Hide this product? Past sales stay in your records.')) return
    const { error } = await supabase.from('products').update({ is_active: false }).eq('id', item.product_id)
    if (error) setErr(error.message)
    else onDone('Product hidden')
  }

  return (
    <form onSubmit={save}>
      <label>Name</label>
      <input className="input" required value={f.name} onChange={set('name')} />
      <label>Category</label>
      <input className="input" list="cats2" value={f.category} onChange={set('category')} />
      <datalist id="cats2">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <label>Buying price (RWF)</label>
      <input className="input" type="number" inputMode="decimal" required min="0" value={f.buying} onChange={set('buying')} />
      <label>Selling price (RWF)</label>
      <input className="input" type="number" inputMode="decimal" required min="0" value={f.selling} onChange={set('selling')} />
      <label>Low-stock limit</label>
      <input className="input" type="number" inputMode="numeric" min="0" value={f.limit} onChange={set('limit')} />
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</button>
      <button type="button" className="btn btn-light" onClick={hide}>Hide this product</button>
    </form>
  )
}

function Check({ items, onDone }) {
  const [counts, setCounts] = useState({})
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const diffs = items
    .filter((i) => counts[i.product_id] !== undefined && counts[i.product_id] !== '')
    .map((i) => ({ ...i, counted: Number(counts[i.product_id]), diff: Number(counts[i.product_id]) - i.quantity_left }))
    .filter((d) => d.diff !== 0)

  async function apply() {
    if (!window.confirm('Adjust ' + diffs.length + ' product(s) to your counted numbers?')) return
    setBusy(true); setErr('')
    for (const d of diffs) {
      const { error } = await supabase.rpc('adjust_stock', { p_product_id: d.product_id, p_counted: d.counted, p_note: note || 'Stock check' })
      if (error) { setErr(d.name + ': ' + error.message); setBusy(false); return }
    }
    setBusy(false); setCounts({}); setNote('')
    onDone('✅ ' + diffs.length + ' product(s) adjusted')
  }

  return (
    <>
      <p className="muted">Count what is on your shelf and type it in. Leave blank to skip.</p>
      {items.map((i) => {
        const c = counts[i.product_id]
        const has = c !== undefined && c !== ''
        const diff = has ? Number(c) - i.quantity_left : 0
        return (
          <div className="item" key={i.product_id}>
            <div className="row">
              <div>
                <div className="name">{i.name}</div>
                <div className="muted">App says: <b>{i.quantity_left}</b></div>
              </div>
              <input className="input" style={{ width: 100, textAlign: 'center' }} type="number" inputMode="numeric" min="0" placeholder="Counted"
                value={c ?? ''} onChange={(e) => setCounts({ ...counts, [i.product_id]: e.target.value })} />
            </div>
            {has && (
              <div className={diff === 0 ? 'pos' : 'neg'} style={{ marginTop: 6, fontWeight: 700 }}>
                {diff === 0 ? '✅ Matches' : diff > 0 ? `+${diff} more than the app` : `${diff} less than the app`}
              </div>
            )}
          </div>
        )
      })}
      <label>Note for the adjustment</label>
      <input className="input" placeholder="e.g. Weekly count, 2 broken" value={note} onChange={(e) => setNote(e.target.value)} />
      {err && <div className="error">{err}</div>}
      <button className="btn" disabled={busy || diffs.length === 0} onClick={apply}>
        {busy ? 'Adjusting...' : diffs.length ? `Adjust ${diffs.length} difference(s)` : 'No differences to adjust'}
      </button>
    </>
  )
}
