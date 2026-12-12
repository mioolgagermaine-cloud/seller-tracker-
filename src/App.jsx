import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Login from './screens/Login'
import Stock from './screens/Stock'
import Sell from './screens/Sell'
import Return from './screens/Return'
import Money from './screens/Money'
import Reports from './screens/Reports'

const TABS = [
  { id: 'stock', label: 'Stock', icon: '📦', Screen: Stock },
  { id: 'sell', label: 'Sell', icon: '🛒', Screen: Sell },
  { id: 'return', label: 'Return', icon: '↩️', Screen: Return },
  { id: 'money', label: 'Money', icon: '💰', Screen: Money },
  { id: 'reports', label: 'Reports', icon: '📊', Screen: Reports },
]

export default function App() {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState('sell')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => listener.subscription.unsubscribe()
  }, [])

  if (!ready) return <div className="content">Loading...</div>
  if (!session) return <Login />

  const current = TABS.find((t) => t.id === tab)
  const Screen = current.Screen

  return (
    <div className="app">
      <header className="topbar">
        <h1>{current.icon} {current.label}</h1>
        <button className="link-btn" onClick={() => supabase.auth.signOut()}>Log out</button>
      </header>
      <main className="content"><Screen key={tab} /></main>
      <nav className="tabbar">
        <div className="tabbar-inner">
          {TABS.map((t) => (
            <button key={t.id} className={'tab' + (tab === t.id ? ' active' : '')} onClick={() => setTab(t.id)}>
              <span className="icon">{t.icon}</span>{t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
