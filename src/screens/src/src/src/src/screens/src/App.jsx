import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Login from './screens/Login'

const TABS = [
  { id: 'stock', label: 'Stock', icon: '📦' },
  { id: 'sell', label: 'Sell', icon: '🛒' },
  { id: 'return', label: 'Return', icon: '↩️' },
  { id: 'money', label: 'Money', icon: '💰' },
  { id: 'reports', label: 'Reports', icon: '📊' },
]

// Temporary screen. We replace these one by one in the next steps.
function Placeholder({ title }) {
  const [status, setStatus] = useState('Checking database...')

  useEffect(() => {
    supabase
      .from('product_stock')
      .select('*', { count: 'exact', head: true })
      .then(({ count, error }) => {
        if (error) setStatus('❌ ' + error.message)
        else setStatus('✅ Database connected. Products: ' + count)
      })
  }, [])

  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="muted">This screen is coming in the next steps.</p>
      <p>{status}</p>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState('stock')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  if (!ready) return <div className="content">Loading...</div>
  if (!session) return <Login />

  const current = TABS.find((t) => t.id === tab)

  return (
    <div className="app">
      <header className="topbar">
        <h1>{current.icon} {current.label}</h1>
        <button className="link-btn" onClick={() => supabase.auth.signOut()}>
          Log out
        </button>
      </header>

      <main className="content">
        <Placeholder title={current.label} />
      </main>

      <nav className="tabbar">
        <div className="tabbar-inner">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={'tab' + (tab === t.id ? ' active' : '')}
              onClick={() => setTab(t.id)}
            >
              <span className="icon">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
