import Av from './Av'
import { useState } from 'react'
import { ago, type Post, type ReactionKind } from '../lib/api'
import { PLink } from '../lib/nav'
import Comments from './Comments'
import PostStats from './PostStats'
import { trackView } from '../lib/views'
import { useEffect, useRef } from 'react'
import { tr, useLang } from '../lib/i18n'

export const REACTIONS: { kind: ReactionKind; emoji: string; label: Parameters<typeof tr>[0] }[] = [
  { kind: 'congrats', emoji: '👏', label: 'react.congrats' },
  { kind: 'insightful', emoji: '💡', label: 'react.insightful' },
  { kind: 'love', emoji: '❤️', label: 'react.love' },
  { kind: 'laugh', emoji: '😂', label: 'react.laugh' },
]

function Sensor({ id }: { id: number }) {
  const r = useRef<HTMLSpanElement>(null)
  useEffect(() => (r.current?.parentElement ? trackView(r.current.parentElement, id) : undefined), [id])
  return <span ref={r} hidden />
}

export default function Posts({ posts, canReact, onReact, big, onCommented, toast, myId }: {
  myId?: string; posts: Post[]; canReact: boolean; onReact: (id: number, k: ReactionKind) => void; big?: boolean
  onCommented?: () => void; toast?: (m: string) => void
}) {
  const { lang } = useLang()
  const [open, setOpen] = useState<number | null>(null)
  const [stats, setStats] = useState<number | null>(null)
  if (!posts.length) return <p className="empty">{tr('post.empty')}</p>
  return (
    <ul className={big ? 'posts big' : 'posts'}>
      {posts.map((p) => (
        <li key={p.id} className={p.kind === 'announce' ? 'post announce' : 'post'}>
          {!big && myId && p.author_id !== myId && <Sensor id={p.id} />}
          <div className="p-head">
            <PLink id={p.author_id} className="av-l"><Av id={p.author_id} emoji={p.author_emoji} /></PLink>
            <span className="who"><PLink id={p.author_id}><b>{p.author_name}</b></PLink><small>{p.author_headline}</small></span>
            <small className="p-time">{ago(p.created_at)}</small>
          </div>
          <p className="p-body">{p.kind === 'announce' && <span aria-hidden>🎉 </span>}{p.kind === 'announce' && <b>{p.author_name}{lang === 'ko' && p.body.startsWith('님') ? '' : ' '}</b>}{p.body}</p>
          <div className="reacts">
            {REACTIONS.map((r) => (
              <button key={r.kind} className={p[r.kind] > 0 || p.my_reactions.includes(r.kind) ? (p.my_reactions.includes(r.kind) ? 'rx mine' : 'rx has') : 'rx'}
                disabled={!canReact} title={canReact ? tr(r.label) : tr('react.join')} onClick={() => onReact(p.id, r.kind)}>
                <span>{r.emoji}</span><i>{p[r.kind]}</i><em>{tr(r.label)}</em>
              </button>
            ))}
          </div>
          {!big && (
            <>
              <button className="cm-toggle" onClick={() => setOpen(open === p.id ? null : p.id)}>
                {tr(p.comment_count === 1 ? 'post.comment_one' : 'post.comment_many', { n: p.comment_count })}
              </button>
              {p.impressions !== undefined && <small className="vw">{tr(p.impressions === 1 ? 'post.views_one' : 'post.views', { n: p.impressions })}</small>}
              {myId && p.author_id === myId && p.impressions !== undefined && <button className="cm-toggle" onClick={() => setStats(stats === p.id ? null : p.id)}>{tr('an.btn')}</button>}
              {stats === p.id && <PostStats id={p.id} />}
              {open === p.id && <Comments post={p.id} canComment={canReact} onPosted={() => onCommented?.()} toast={toast} />}
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
