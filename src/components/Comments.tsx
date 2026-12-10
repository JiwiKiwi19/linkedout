import Av from './Av'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ago, createComment, fetchComments, friendlyError, type Comment } from '../lib/api'
import { PLink } from '../lib/nav'
import { hasBackend, supabase } from '../lib/supabase'

export default function Comments({ post, canComment, onPosted, toast }: { post: number; canComment: boolean; onPosted: () => void; toast?: (m: string) => void }) {
  const [list, setList] = useState<Comment[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const load = useCallback(() => fetchComments(post).then(setList), [post])

  useEffect(() => {
    load()
    if (!hasBackend) return
    const ch = supabase.channel(`cm-${post}-${Math.random()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments', filter: `post_id=eq.${post}` }, () => {
        clearTimeout(timer.current)
        timer.current = setTimeout(load, 500)
      })
      .subscribe()
    return () => { clearTimeout(timer.current); supabase.removeChannel(ch) }
  }, [post, load])

  const send = async () => {
    if (!text.trim()) return
    setBusy(true)
    try {
      await createComment(post, text)
      setText('')
      await load()
      onPosted()
    } catch (e) {
      toast?.(friendlyError(e))
    }
    setBusy(false)
  }

  return (
    <div className="comments">
      {list === null ? <p className="empty">Loading hot takes…</p> : !list.length && <p className="empty">No comments yet. Be the first to add nothing.</p>}
      {list?.map((c) => (
        <div key={c.id} className="cm">
          <PLink id={c.author_id}><Av id={c.author_id} emoji={c.author_emoji} cls="sm" /></PLink>
          <p><PLink id={c.author_id}><b>{c.author_name}</b></PLink> {c.body} <small>{ago(c.created_at)}</small></p>
        </div>
      ))}
      {canComment && (
        <form className="cm-form" onSubmit={(e) => { e.preventDefault(); send() }}>
          <input value={text} maxLength={200} placeholder="Add a thoughtful reaction…" onChange={(e) => setText(e.target.value)} />
          <button className="cta small" disabled={busy || !text.trim()}>Reply</button>
        </form>
      )}
    </div>
  )
}
