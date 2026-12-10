import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchProfiles, fetchRecent, fetchSkills, fetchTop, type Endorsement, type Profile, type Skill, type Top } from './api'
import { hasBackend, supabase } from './supabase'

export function useSkills() {
  const [skills, setSkills] = useState<Skill[]>([])
  useEffect(() => { fetchSkills().then(setSkills) }, [])
  return skills
}

export function useProfiles(pollMs = 8000) {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [loaded, setLoaded] = useState(false)
  const refresh = useCallback(async () => { setProfiles(await fetchProfiles()); setLoaded(true) }, [])
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, pollMs)
    return () => clearInterval(t)
  }, [refresh, pollMs])
  return { profiles, loaded, refresh }
}

export function useTop(n: number, ms = 5000) {
  const [top, setTop] = useState<Top[]>([])
  const refresh = useCallback(async () => setTop(await fetchTop(n)), [n])
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, ms)
    return () => clearInterval(t)
  }, [refresh, ms])
  return { top, refresh }
}

export type FeedItem = Endorsement & { fromName: string; fromEmoji: string; toName: string; skill: string }

export function useFeed(limit: number, profiles: Profile[], refreshProfiles: () => Promise<void>, skills: Skill[]) {
  const [raw, setRaw] = useState<Endorsement[]>([])
  const pmap = useRef(new Map<string, Profile>())
  const [, bump] = useState(0)
  for (const p of profiles) pmap.current.set(p.id, p)

  useEffect(() => {
    if (!hasBackend) return
    let alive = true
    fetchRecent(limit).then((r) => alive && setRaw(r))
    const ch = supabase
      .channel(`feed-${limit}-${Math.random()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'endorsements' }, (payload) => {
        const e = payload.new as Endorsement
        setRaw((prev) => (prev.some((x) => x.id === e.id) ? prev : [e, ...prev].slice(0, limit)))
        if (!pmap.current.has(e.from_id) || !pmap.current.has(e.to_id)) refreshProfiles().then(() => bump((x) => x + 1))
      })
      .subscribe()
    const t = setInterval(() => bump((x) => x + 1), 5000) // keep "ago" fresh
    return () => {
      alive = false
      clearInterval(t)
      supabase.removeChannel(ch)
    }
  }, [limit, refreshProfiles])

  const smap = new Map(skills.map((s) => [s.id, s.label]))
  const items: FeedItem[] = raw.map((e) => {
    const f = pmap.current.get(e.from_id)
    const t = pmap.current.get(e.to_id)
    return { ...e, fromName: f?.name ?? 'Someone', fromEmoji: f?.emoji ?? '🧑', toName: t?.name ?? 'someone', skill: smap.get(e.skill_id) ?? 'something' }
  })
  return items
}
