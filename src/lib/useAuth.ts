import { useCallback, useEffect, useState } from 'react'
import { fetchMyProfile, joinNetwork, type Profile } from './api'
import { hasBackend, supabase } from './supabase'

export function useAuth() {
  const [me, setMe] = useState<Profile | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    fetchMyProfile().then((p) => {
      if (alive) {
        setMe(p)
        setReady(true)
      }
    })
    if (!hasBackend) return () => { alive = false }
    const { data } = supabase.auth.onAuthStateChange((ev) => {
      if (ev === 'SIGNED_OUT') setMe(null)
    })
    return () => {
      alive = false
      data.subscription.unsubscribe()
    }
  }, [])

  const join = useCallback(async (name: string, headline: string, emoji: string) => {
    const p = await joinNetwork(name, headline, emoji)
    setMe(p)
    return p
  }, [])

  return { me, ready, join }
}
