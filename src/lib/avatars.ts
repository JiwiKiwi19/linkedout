import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'

export type AvInfo = { avatar_url?: string | null; open_to_work?: boolean }
let cache = new Map<string, AvInfo>()
const subs = new Set<() => void>()
const emit = () => { cache = new Map(cache); subs.forEach((f) => f()) }

export function cacheProfiles(rows: { id: string; avatar_url?: string | null; open_to_work?: boolean }[]) {
  let changed = false
  for (const r of rows) {
    const o = cache.get(r.id)
    if (!o || o.avatar_url !== r.avatar_url || o.open_to_work !== r.open_to_work) {
      cache.set(r.id, { avatar_url: r.avatar_url, open_to_work: r.open_to_work }); changed = true
    }
  }
  if (changed) emit()
}
export function patchProfile(id: string, p: AvInfo) { cache.set(id, { ...cache.get(id), ...p }); emit() }

export const avatarSrc = (path?: string | null) => (path ? supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl : '')

export function useAv(id: string): AvInfo {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => cache, () => cache).get(id) ?? {}
}
