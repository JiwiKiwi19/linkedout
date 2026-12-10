import { supabase, hasBackend } from './supabase'

export type Profile = { id: string; name: string; headline: string; emoji: string; is_demo: boolean; created_at: string; user_id?: string | null }
export type Skill = { id: number; label: string }
export type Top = { id: string; name: string; headline: string; emoji: string; endorsements: number }
export type SkillCount = { skill_id: number; label: string; cnt: number; endorsed_by_me: boolean }
export type Endorsement = { id: number; from_id: string; to_id: string; skill_id: number; created_at: string }

async function safe<T>(fn: () => PromiseLike<{ data: T | null; error: unknown }>, fallback: T): Promise<T> {
  if (!hasBackend) return fallback
  try {
    const { data, error } = await fn()
    if (error) return fallback
    return data ?? fallback
  } catch {
    return fallback
  }
}

export const fetchProfiles = () =>
  safe<Profile[]>(() => supabase.from('profiles').select('id,name,headline,emoji,is_demo,created_at,user_id').order('created_at', { ascending: false }), [])
export const fetchSkills = () => safe<Skill[]>(() => supabase.from('skills').select('id,label').order('id'), [])
export const fetchRecent = (n: number) =>
  safe<Endorsement[]>(() => supabase.from('endorsements').select('*').order('created_at', { ascending: false }).limit(n), [])
export const fetchTop = (n: number) => safe<Top[]>(() => supabase.rpc('top_people', { p_limit: n }), [])
export const fetchProfileSkills = (id: string) => safe<SkillCount[]>(() => supabase.rpc('profile_skills', { p_profile: id }), [])

export async function fetchMyProfile(): Promise<Profile | null> {
  if (!hasBackend) return null
  try {
    const { data: s } = await supabase.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) return null
    const { data } = await supabase.from('profiles').select('id,name,headline,emoji,is_demo,created_at,user_id').eq('user_id', uid).maybeSingle()
    return (data as Profile) ?? null
  } catch {
    return null
  }
}

export async function joinNetwork(name: string, headline: string, emoji: string): Promise<Profile> {
  if (!hasBackend) throw new Error('The network is offline. Very on-brand.')
  const { data: s } = await supabase.auth.getSession()
  if (!s.session) {
    const { error } = await supabase.auth.signInAnonymously()
    if (error) throw error
  }
  const { error } = await supabase.rpc('upsert_profile', { p_name: name, p_headline: headline, p_emoji: emoji })
  if (error) throw error
  const me = await fetchMyProfile()
  if (!me) throw new Error('Profile went missing. Synergy failure.')
  return me
}

export async function endorse(to: string, skill: number): Promise<{ duplicate: boolean }> {
  const { data, error } = await supabase.rpc('endorse', { p_to: to, p_skill: skill })
  if (error) throw error
  return { duplicate: Boolean((data as { duplicate?: boolean } | null)?.duplicate) }
}

export function friendlyError(e: unknown): string {
  const m = String((e as { message?: string })?.message ?? e).toLowerCase()
  if (m.includes('slow down')) return 'Slow down, Thought Leader. HR is watching your velocity.'
  if (m.includes('post must')) return 'Posts must be 1-280 characters. Even thought leaders need an edit.'
  if (m.includes('yourself')) return 'Self-endorsement detected. Bold. Denied.'
  if (m.includes('profile first')) return 'Join the network first. Networking requires a network.'
  if (m.includes('auth')) return 'Please re-onboard. Your session was restructured.'
  return 'That did not synergize. Try again.'
}

export function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

export type Post = {
  id: number; author_id: string; author_name: string; author_headline: string; author_emoji: string
  body: string; kind: 'post' | 'announce'; created_at: string
  congrats: number; insightful: number; love: number; laugh: number; my_reactions: string[]
}
export type ReactionKind = 'congrats' | 'insightful' | 'love' | 'laugh'

// null = RPC unavailable (e.g. migration not applied): callers hide the posts section.
export async function fetchPosts(n: number): Promise<Post[] | null> {
  if (!hasBackend) return null
  try {
    const { data, error } = await supabase.rpc('post_feed', { p_limit: n })
    if (error || !Array.isArray(data)) return null
    return (data as Post[]).map((p) => ({ ...p, congrats: +p.congrats, insightful: +p.insightful, love: +p.love, laugh: +p.laugh, my_reactions: p.my_reactions ?? [] }))
  } catch {
    return null
  }
}

export async function createPost(body: string): Promise<void> {
  const { error } = await supabase.rpc('create_post', { p_body: body })
  if (error) throw error
}

export async function react(post: number, kind: ReactionKind): Promise<boolean> {
  const { data, error } = await supabase.rpc('react', { p_post: post, p_kind: kind })
  if (error) throw error
  return Boolean((data as { reacted?: boolean } | null)?.reacted)
}
