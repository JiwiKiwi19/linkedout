import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { fetchDmUnread, fetchUnread, type Profile } from './api'
import { hasBackend, supabase } from './supabase'
import { useAuth } from './useAuth'

type Ctx = {
  me: Profile | null; ready: boolean; join: (n: string, h: string, e: string) => Promise<Profile>
  q: string; setQ: (q: string) => void
  notifUnread: number; dmUnread: number; clearNotif: () => void; refreshCounts: () => void
  tick: number // bumps on realtime events so open pages can reload
  toast: (m: string) => void
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const useApp = () => useContext(C)

export function AppProvider({ children }: { children: ReactNode }) {
  const { me, ready, join } = useAuth()
  const [q, setQ] = useState('')
  const [notifUnread, setNotif] = useState(0)
  const [dmUnread, setDm] = useState(0)
  const [tick, setTick] = useState(0)
  const [msg, setMsg] = useState('')
  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg((c) => (c === m ? '' : c)), 2600) }, [])
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const myId = me?.id

  const refreshCounts = useCallback(async () => {
    if (!myId) { setNotif(0); setDm(0); return }
    setNotif(await fetchUnread())
    setDm(await fetchDmUnread())
  }, [myId])

  // one set of realtime subscriptions + one poll for the whole app (not per tab)
  useEffect(() => {
    refreshCounts()
    if (!hasBackend || !myId) return
    const soon = () => { clearTimeout(timer.current); timer.current = setTimeout(() => { refreshCounts(); setTick((x) => x + 1) }, 800) }
    let ch = supabase.channel(`app-${Math.random()}`)
    for (const t of ['endorsements', 'reactions', 'comments', 'connections']) ch = ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: t }, soon)
    ch = ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `to_id=eq.${myId}` }, soon)
    ch.subscribe((st) => { if (st === 'SUBSCRIBED') refreshCounts() })
    const iv = setInterval(refreshCounts, 15000)
    return () => { clearTimeout(timer.current); clearInterval(iv); supabase.removeChannel(ch) }
  }, [refreshCounts, myId])

  return (
    <C.Provider value={{ me, ready, join, q, setQ, notifUnread, dmUnread, clearNotif: () => setNotif(0), refreshCounts, tick, toast }}>
      {children}
      {msg && <div className="toast">{msg}</div>}
    </C.Provider>
  )
}
