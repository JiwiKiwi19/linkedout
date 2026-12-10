import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchPosts, fetchProfiles, fetchRecent, fetchSkills, fetchTop, react, type Endorsement, type Post, type Profile, type ReactionKind, type Skill, type Top } from './api'
import { hasBackend, supabase } from './supabase'
import { tr } from './i18n'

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
    return { ...e, fromName: f?.name ?? tr('feed.someone'), fromEmoji: f?.emoji ?? '🧑', toName: t?.name ?? tr('feed.someone_l'), skill: smap.get(e.skill_id) ?? tr('feed.something') }
  })
  return items
}

export function usePosts(limit: number, pollMs = 15000, author?: string) {
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [failed, setFailed] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const load = useCallback(async () => {
    const r = await fetchPosts(limit, author)
    if (r) { setPosts(r); setFailed(false) } else setFailed(true)
  }, [limit, author])
  const soon = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(load, 800)
  }, [load])

  useEffect(() => {
    load()
    if (!hasBackend) return
    const ch = supabase
      .channel(`posts-${limit}-${Math.random()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, () => load())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'reactions' }, soon)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'reactions' }, soon)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, soon)
      .subscribe()
    const t = setInterval(load, pollMs)
    const tick = setInterval(() => setPosts((p) => (p ? [...p] : p)), 10000) // keep "ago" fresh
    return () => {
      clearTimeout(timer.current)
      clearInterval(t)
      clearInterval(tick)
      supabase.removeChannel(ch)
    }
  }, [limit, pollMs, load, soon])

  const toggle = useCallback(async (id: number, kind: ReactionKind) => {
    const flip = () => setPosts((prev) => prev && prev.map((p) => {
      if (p.id !== id) return p
      const on = p.my_reactions.includes(kind)
      return { ...p, [kind]: Math.max(0, p[kind] + (on ? -1 : 1)), my_reactions: on ? p.my_reactions.filter((k) => k !== kind) : [...p.my_reactions, kind] }
    }))
    flip()
    try {
      await react(id, kind)
    } catch (e) {
      flip()
      throw e
    }
  }, [])

  return { posts: failed ? null : posts, reload: load, toggle }
}
