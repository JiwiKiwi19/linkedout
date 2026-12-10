import { ago, type Post, type ReactionKind } from '../lib/api'

export const REACTIONS: { kind: ReactionKind; emoji: string; label: string }[] = [
  { kind: 'congrats', emoji: '👏', label: 'Congrats' },
  { kind: 'insightful', emoji: '💡', label: 'Insightful' },
  { kind: 'love', emoji: '❤️', label: 'Love' },
  { kind: 'laugh', emoji: '😂', label: 'Laugh' },
]

export default function Posts({ posts, canReact, onReact, big }: {
  posts: Post[]; canReact: boolean; onReact: (id: number, k: ReactionKind) => void; big?: boolean
}) {
  if (!posts.length) return <p className="empty">No posts yet. The silence is deafening. Say something unnecessary.</p>
  return (
    <ul className={big ? 'posts big' : 'posts'}>
      {posts.map((p) => (
        <li key={p.id} className={p.kind === 'announce' ? 'post announce' : 'post'}>
          <div className="p-head">
            <span className="av">{p.author_emoji}</span>
            <span className="who"><b>{p.author_name}</b><small>{p.author_headline}</small></span>
            <small className="p-time">{ago(p.created_at)}</small>
          </div>
          <p className="p-body">{p.kind === 'announce' && <span aria-hidden>🎉 </span>}{p.kind === 'announce' && <b>{p.author_name} </b>}{p.body}</p>
          <div className="reacts">
            {REACTIONS.map((r) => (
              <button key={r.kind} className={p[r.kind] > 0 || p.my_reactions.includes(r.kind) ? (p.my_reactions.includes(r.kind) ? 'rx mine' : 'rx has') : 'rx'}
                disabled={!canReact} title={canReact ? r.label : 'Join to react'} onClick={() => onReact(p.id, r.kind)}>
                <span>{r.emoji}</span><i>{p[r.kind]}</i><em>{r.label}</em>
              </button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  )
}
