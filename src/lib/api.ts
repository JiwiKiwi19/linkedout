import { supabase, hasBackend } from './supabase'
import { cacheProfiles } from './avatars'
import { promoNudge } from './promo'
import { getLang, tr, tx } from './i18n'

export type Profile = { id: string; name: string; headline: string; emoji: string; is_demo: boolean; created_at: string; user_id?: string | null; avatar_url?: string | null; open_to_work?: boolean }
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

const COLS = 'id,name,headline,emoji,is_demo,created_at,user_id'
const EXT = ',avatar_url,open_to_work'
type Res<T> = { data: T | null; error: unknown }
const trProfile = <T extends { name: string; headline: string }>(p: T): T => ({ ...p, name: tx(p.name), headline: tx(p.headline) })
export async function fetchProfiles(): Promise<Profile[]> {
  if (!hasBackend) return []
  const q = (c: string) => supabase.from('profiles').select(c).order('created_at', { ascending: false }) as unknown as PromiseLike<Res<Profile[]>>
  try {
    let r = await q(COLS + EXT)
    if (r.error) r = await q(COLS) // batch 2 migration not applied
    const rows = (r.data ?? []).map(trProfile)
    cacheProfiles(rows)
    return rows
  } catch {
    return []
  }
}
export const fetchSkills = () => safe<Skill[]>(() => supabase.from('skills').select('id,label').order('id'), []).then((r) => r.map((s) => ({ ...s, label: tx(s.label) })))
export const fetchRecent = (n: number) =>
  safe<Endorsement[]>(() => supabase.from('endorsements').select('*').order('created_at', { ascending: false }).limit(n), [])
export const fetchTop = (n: number) => safe<Top[]>(() => supabase.rpc('top_people', { p_limit: n }), []).then((r) => r.map(trProfile))
export const fetchProfileSkills = (id: string) => safe<SkillCount[]>(() => supabase.rpc('profile_skills', { p_profile: id }), []).then((r) => r.map((s) => ({ ...s, label: tx(s.label) })))

export async function fetchMyProfile(): Promise<Profile | null> {
  if (!hasBackend) return null
  try {
    const { data: s } = await supabase.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) return null
    const q = (c: string) => supabase.from('profiles').select(c).eq('user_id', uid).maybeSingle() as unknown as PromiseLike<Res<Profile>>
    let r = await q(COLS + EXT)
    if (r.error) r = await q(COLS)
    if (r.data) cacheProfiles([r.data])
    return r.data ? trProfile(r.data) : null
  } catch {
    return null
  }
}

export async function joinNetwork(name: string, headline: string, emoji: string): Promise<Profile> {
  if (!hasBackend) throw new Error(tr('err.offline'))
  const { data: s } = await supabase.auth.getSession()
  if (!s.session) {
    const { error } = await supabase.auth.signInAnonymously()
    if (error) throw error
  }
  const { error } = await supabase.rpc('upsert_profile', { p_name: name, p_headline: headline, p_emoji: emoji })
  if (error) throw error
  const me = await fetchMyProfile()
  if (!me) throw new Error(tr('err.missing'))
  return me
}

export async function endorse(to: string, skill: number): Promise<{ duplicate: boolean }> {
  const { data, error } = await supabase.rpc('endorse', { p_to: to, p_skill: skill })
  if (error) throw error
  if (!(data as { duplicate?: boolean } | null)?.duplicate) promoNudge()
  return { duplicate: Boolean((data as { duplicate?: boolean } | null)?.duplicate) }
}

export function friendlyError(e: unknown): string {
  const m = String((e as { message?: string })?.message ?? e).toLowerCase()
  if (m.includes('slow down')) return tr('err.slow')
  if (m.includes('connect first')) return tr('err.connect')
  if (m.includes('message must')) return tr('err.message')
  if (m.includes('avatar path')) return tr('err.avatar')
  if (m.includes('comment must')) return tr('err.comment')
  if (m.includes('about must')) return tr('err.about')
  if (m.includes('invalid experience')) return tr('pe.err_exp')
  if (m.includes('name must')) return tr('pe.err_name')
  if (m.includes('headline must')) return tr('pe.err_headline')
  if (m.includes('location must')) return tr('pe.err_loc')
  if (m.includes('request not found')) return tr('err.request')
  if (m.includes('post must')) return tr('err.post')
  if (m.includes('yourself')) return tr('err.self')
  if (m.includes('profile first')) return tr('err.profile')
  if (m.includes('auth')) return tr('err.auth')
  return tr('err.generic')
}

export function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 5) return tr('time.now')
  if (s < 60) return tr('time.s', { n: s })
  if (s < 3600) return tr('time.m', { n: Math.floor(s / 60) })
  if (s < 86400) return tr('time.h', { n: Math.floor(s / 3600) })
  if (getLang() === 'ko' && s < 172800) return '어제'
  return tr('time.d', { n: Math.floor(s / 86400) })
}

export type Post = {
  id: number; author_id: string; author_name: string; author_headline: string; author_emoji: string
  body: string; kind: 'post' | 'announce'; created_at: string
  congrats: number; insightful: number; love: number; laugh: number; my_reactions: string[]; comment_count: number
  impressions?: number
}
export type PostStats = { impressions: number; unique_viewers: number; reactions: Record<string, number>; comments: number; score: number; top_viewers: { name: string; emoji: string; views: number }[] }

// null when the analytics migration is not applied (callers hide the UI)
export async function fetchPostStats(id: number): Promise<PostStats | null> {
  try {
    const { data, error } = await supabase.rpc('post_stats', { p_post: id })
    if (error || !data) return null
    const d = data as PostStats
    return { ...d, top_viewers: (d.top_viewers ?? []).map((v) => ({ ...v, name: tx(v.name) })) }
  } catch { return null }
}

async function viewCounts(ids: number[]): Promise<Map<number, number>> {
  const m = new Map<number, number>()
  try {
    const { data, error } = await supabase.rpc('posts_view_counts', { p_ids: ids })
    if (!error && Array.isArray(data)) for (const r of data as { post_id: number; impressions: number }[]) m.set(+r.post_id, +r.impressions)
    else return new Map([[-1, -1]])
  } catch { return new Map([[-1, -1]]) }
  return m
}
export type ReactionKind = 'congrats' | 'insightful' | 'love' | 'laugh'

// null = RPC unavailable (e.g. migration not applied): callers hide the posts section.
export async function fetchPosts(n: number, author?: string): Promise<Post[] | null> {
  if (!hasBackend) return null
  try {
    const { data, error } = author ? await supabase.rpc('profile_posts', { p_profile: author, p_limit: n }) : await supabase.rpc('post_feed', { p_limit: n })
    if (error || !Array.isArray(data)) return null
    const vc = await viewCounts((data as Post[]).map((p) => p.id))
    const vOk = !vc.has(-1)
    return (data as Post[]).map((p) => ({ impressions: vOk ? vc.get(p.id) ?? 0 : undefined, ...p, author_name: tx(p.author_name), author_headline: tx(p.author_headline), body: tx(p.body), congrats: +p.congrats, insightful: +p.insightful, love: +p.love, laugh: +p.laugh, my_reactions: p.my_reactions ?? [], comment_count: +(p.comment_count ?? 0) }))
  } catch {
    return null
  }
}

export async function createPost(body: string): Promise<void> {
  const { error } = await supabase.rpc('create_post', { p_body: body })
  if (error) throw error
  promoNudge()
}

export async function react(post: number, kind: ReactionKind): Promise<boolean> {
  const { data, error } = await supabase.rpc('react', { p_post: post, p_kind: kind })
  if (error) throw error
  return Boolean((data as { reacted?: boolean } | null)?.reacted)
}

export type Comment = { id: number; author_id: string; author_name: string; author_emoji: string; body: string; created_at: string }
export type Overview = {
  id: string; name: string; headline: string; emoji: string; about: string; created_at: string; is_demo: boolean
  connection_count: number; connection_state: 'self' | 'none' | 'pending_out' | 'pending_in' | 'connected'
  endorsements_received: number; endorsements_given: number; posts_count: number; is_me: boolean
  location?: string; experience?: Exp[]
}
export type Notif = { kind: 'endorse' | 'react' | 'comment' | 'connect_request' | 'connected'; actor_id: string; actor_name: string; actor_emoji: string; detail: string | null; post_id: number | null; created_at: string }

export const fetchComments = (post: number) => safe<Comment[]>(() => supabase.rpc('post_comments', { p_post: post }), []).then((r) => r.map((c) => ({ ...c, author_name: tx(c.author_name), body: tx(c.body) })))
export const fetchOverview = (id: string) => safe<Overview | null>(() => supabase.rpc('profile_overview', { p_profile: id }), null).then((o) => (o ? trProfile(o) : o))
export const fetchNotifs = () => safe<Notif[]>(() => supabase.rpc('my_notifications', { p_limit: 30 }), []).then((r) => r.map((n) => ({ ...n, actor_name: tx(n.actor_name), detail: n.detail && tx(n.detail) })))
export const fetchUnread = () => safe<number>(() => supabase.rpc('unread_count'), 0)

async function call(fn: string, args?: Record<string, unknown>) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data
}
export const createComment = (post: number, body: string) => call('create_comment', { p_post: post, p_body: body })
export type Exp = { role: string; company: string; dates: string; desc: string }
export const updateProfile = (name: string, headline: string, location: string, about: string, experience: Exp[]) => call('update_profile', { p_name: name, p_headline: headline, p_location: location, p_about: about, p_experience: experience })
export const updateAbout = (about: string) => call('update_about', { p_about: about })
export const connect = (to: string) => call('connect', { p_to: to }) as Promise<string>
export const acceptConnection = (from: string) => call('accept_connection', { p_from: from })
export const markSeen = () => call('mark_notifications_seen')

export type Convo = { other_id: string; other_name: string; other_emoji: string; last_body: string; last_at: string; unread: number }
export type Msg = { id: number; from_id: string; body: string; created_at: string; is_mine: boolean }
export const fetchConvos = () => safe<Convo[]>(() => supabase.rpc('conversations'), []).then((r) => r.map((c) => ({ ...c, other_name: tx(c.other_name), last_body: tx(c.last_body) })))
export const fetchDmUnread = () => safe<number>(() => supabase.rpc('dm_unread'), 0)
export const fetchThread = (other: string) => safe<Msg[]>(() => supabase.rpc('thread', { p_other: other, p_limit: 100 }), []).then((r) => r.map((m) => ({ ...m, body: tx(m.body) })))
export const sendMessage = (to: string, body: string) => call('send_message', { p_to: to, p_body: body })
export const markThreadSeen = (other: string) => call('mark_thread_seen', { p_other: other })
export const setAvatar = (path: string) => call('set_avatar', { p_path: path })
export const setOpenToWork = (on: boolean) => call('set_open_to_work', { p_on: on })
