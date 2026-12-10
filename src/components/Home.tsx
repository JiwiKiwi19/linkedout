import { useState } from 'react'
import Composer from './Composer'
import Feed from './Feed'
import Posts from './Posts'
import { PromotedPost } from './Promo'
import { friendlyError } from '../lib/api'
import { useApp } from '../lib/app'
import { tr } from '../lib/i18n'
import { go } from '../lib/nav'
import { useFeed, usePosts, useProfiles, useSkills } from '../lib/useData'

function Endorsements({ skills }: { skills: ReturnType<typeof useSkills> }) {
  const { profiles, refresh } = useProfiles()
  const feed = useFeed(15, profiles, refresh, skills)
  return <Feed items={feed} />
}

export default function Home() {
  const { me, ready, toast } = useApp()
  const skills = useSkills()
  const { posts, reload, toggle } = usePosts(30)
  const [seg, setSeg] = useState<'posts' | 'feed'>('posts')

  return (
    <>
      <p className="tagline">{tr('app.tagline')}</p>
      {ready && !me && <a className="cta block" href="/me" onClick={(e) => { e.preventDefault(); go('/me') }}>{tr('app.join_cta')}</a>}
      {me && <Composer name={me.name} skills={skills} onPosted={reload} />}
      <div className="seg" role="tablist">
        <button className={seg === 'posts' ? 'on' : ''} onClick={() => setSeg('posts')}>{tr('home.seg_posts')}</button>
        <button className={seg === 'feed' ? 'on' : ''} onClick={() => setSeg('feed')}>{tr('home.seg_feed')}</button>
      </div>
      {seg === 'posts' && <PromotedPost />}
      {seg === 'feed' ? <Endorsements skills={skills} /> : posts && (
        <Posts myId={me?.id} posts={posts} canReact={!!me} onCommented={reload} toast={toast} onReact={(id, k) => toggle(id, k).catch((e) => toast(friendlyError(e)))} />
      )}
    </>
  )
}
