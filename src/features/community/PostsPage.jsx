import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { EmptyState, useUi } from '../../components/ui.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { FILTER_TABS, deletePost, fetchPosts, formatPostTime, toggleLikePost, togglePinPost } from '../../lib/community.js'
import PostComposerSheet from './PostComposerSheet.jsx'
import PostCommentsSheet from './PostCommentsSheet.jsx'
import { trackEvent } from '../../lib/analytics.js'

export default function PostsPage() {
  const auth = useAuth()
  const ui = useUi()
  const [filter, setFilter] = useState('ทั้งหมด')
  const [posts, setPosts] = useState(null)
  const [err, setErr] = useState('')
  const [composerOpen, setComposerOpen] = useState(false)
  const [activePost, setActivePost] = useState(null)
  const [zoomPhoto, setZoomPhoto] = useState(null)
  const loadSeqRef = useRef(0)

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current
    if (!auth?.cloudEnabled) {
      setPosts([])
      return
    }
    setErr('')
    try {
      const list = await fetchPosts({ category: filter, userId: auth?.user?.id || null })
      if (seq !== loadSeqRef.current) return
      setPosts(list)
    } catch {
      if (seq !== loadSeqRef.current) return
      setErr('โหลดโพสต์ไม่ได้ กรุณาเช็กสัญญาณอินเทอร์เน็ตแล้วลองใหม่')
      setPosts((prev) => prev || [])
    }
  }, [auth?.cloudEnabled, auth?.user?.id, filter])

  useEffect(() => { load() }, [load])

  const openComposer = () => {
    if (!auth?.user) {
      ui.toast('เข้าสู่ระบบก่อนเพื่อตั้งโพสต์พูดคุยกับชาวสวน')
      auth?.openAuth?.()
      return
    }
    setComposerOpen(true)
  }

  const onLike = async (p) => {
    if (!auth?.user) {
      ui.toast('เข้าสู่ระบบก่อนเพื่อกดถูกใจ')
      auth?.openAuth?.()
      return
    }
    const nextLiked = !p.liked
    setPosts((prev) => prev.map((x) => (x.id === p.id ? { ...x, liked: nextLiked, likeCount: Math.max(0, x.likeCount + (nextLiked ? 1 : -1)) } : x)))
    try {
      await toggleLikePost(p.id, auth.user.id, p.liked)
    } catch {
      // ย้อนกลับถ้าส่งไม่สำเร็จ
      setPosts((prev) => prev.map((x) => (x.id === p.id ? { ...x, liked: p.liked, likeCount: p.likeCount } : x)))
      ui.toast('กดถูกใจไม่สำเร็จ ลองใหม่อีกครั้ง')
    }
  }

  const onPin = async (p) => {
    try {
      await togglePinPost(p.id, !p.is_pinned)
      ui.toast(p.is_pinned ? 'เลิกปักหมุดแล้ว' : 'ปักหมุดไว้บนสุดแล้ว')
      load()
    } catch {
      ui.toast('เปลี่ยนสถานะปักหมุดไม่สำเร็จ')
    }
  }

  const onDelete = async (p) => {
    const ok = await ui.confirm({ title: 'ลบโพสต์นี้?', text: 'โพสต์และความคิดเห็นด้านในจะถูกลบออกทั้งหมด', ok: 'ลบโพสต์', danger: true })
    if (!ok) return
    try {
      await deletePost(p.id)
      setPosts((prev) => prev.filter((x) => x.id !== p.id))
      ui.toast('ลบโพสต์แล้ว')
    } catch {
      ui.toast('ลบโพสต์ไม่สำเร็จ')
    }
  }

  return (
    <section className="page posts-page">
      <div className="page-head">
        <div>
          <h1>ชุมชนชาวสวน</h1>
          <p className="muted small">พูดคุย แชร์ความรู้ และถามปัญหาในสวนร่วมกัน</p>
        </div>
        {auth?.isAdmin && <span className="badge admin-pill">★ แอดมิน</span>}
      </div>

      {/* กล่องตั้งโพสต์แบบ Facebook อยู่บนสุด เห็นชัดกดง่าย */}
      <button type="button" className="card composer-bar" data-tour="posts-composer" onClick={openComposer}>
        <span className="composer-ico" aria-hidden="true"><Icon name="edit" size={20} /></span>
        <span className="grow composer-prompt">
          {auth?.user
            ? (auth.isAdmin ? 'เขียนประกาศ หรือตั้งโพสต์ใหม่...' : 'ถามปัญหา หรือแชร์ความรู้ในสวน...')
            : 'เข้าสู่ระบบเพื่อตั้งโพสต์พูดคุยกับชาวสวน...'}
        </span>
        <span className="btn btn-primary composer-cta">
          {auth?.user ? '+ โพสต์' : 'เข้าสู่ระบบ'}
        </span>
      </button>

      {/* ปุ่มกรองหมวดใหญ่ ชัด อ่านง่าย */}
      <div className="type-chips" role="tablist" aria-label="หมวดหมู่โพสต์" data-tour="posts-filter">
        {FILTER_TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={filter === t}
            className={`chip ${filter === t ? 'on' : ''}`}
            onClick={() => setFilter(t)}
          >
            {t === 'ประกาศ' ? '📢 ประกาศ' : t}
          </button>
        ))}
      </div>

      {err && (
        <div className="warn row">
          <span className="grow">{err}</span>
          <button type="button" className="btn" onClick={load}>ลองใหม่</button>
        </div>
      )}

      {posts === null ? (
        <div className="card empty"><p className="muted">กำลังโหลดโพสต์ชุมชน...</p></div>
      ) : posts.length === 0 ? (
        <div className="card">
          <EmptyState title={filter === 'ทั้งหมด' ? 'ยังไม่มีโพสต์ในชุมชน' : `ยังไม่มีโพสต์หมวด "${filter}"`}>
            <p className="small">เริ่มแชร์ความรู้หรือถามปัญหาในสวนเป็นคนแรกได้เลย</p>
            <button type="button" className="btn btn-primary" onClick={openComposer}>
              {auth?.user ? '+ ตั้งโพสต์แรก' : 'เข้าสู่ระบบเพื่อเริ่มโพสต์'}
            </button>
          </EmptyState>
        </div>
      ) : (
        <div className="stack-12">
          {posts.map((p) => {
            const isAnnounce = p.is_pinned || p.category === 'ประกาศ'
            const canDelete = Boolean(auth?.user && (auth.user.id === p.author_id || auth.isAdmin))
            const initial = (p.author_name || 'ช').trim().charAt(0).toUpperCase()
            return (
              <article key={p.id} className={`card card-tight post-card ${isAnnounce ? 'pinned' : ''}`}>
                {isAnnounce && (
                  <div className="post-pin-bar">
                    <span>{p.is_pinned ? '📌 ประกาศปักหมุดจากผู้ดูแล' : '📢 ประกาศจากผู้ดูแล'}</span>
                  </div>
                )}
                <div className="post-inner">
                  <div className="post-head">
                    {p.author_avatar ? (
                      <img src={p.author_avatar} alt="" className="post-avatar-img" loading="lazy" />
                    ) : (
                      <span className={`post-avatar ${p.author_is_admin ? 'admin' : ''}`} aria-hidden="true">{initial}</span>
                    )}
                    <div className="grow">
                      <div className="row post-author-row">
                        <b>{p.author_name}</b>
                        {p.author_is_admin && <span className="badge">แอดมิน</span>}
                      </div>
                      <span className="small muted">{formatPostTime(p.created_at)}</span>
                    </div>
                    <span className={`post-cat ${p.category === 'ประกาศ' ? 'gold' : ''}`}>{p.category}</span>
                  </div>

                  <p className="post-body">{p.body}</p>

                  {p.photo_url && (
                    <button type="button" className="post-photo-btn" onClick={() => setZoomPhoto(p)} aria-label="ดูรูปขนาดใหญ่">
                      <img src={p.photo_url} alt="" className="post-photo" loading="lazy" />
                    </button>
                  )}

                  <div className="post-actions">
                    <button type="button" className={`post-act-btn ${p.liked ? 'liked' : ''}`} onClick={() => onLike(p)}>
                      <span>👍</span>
                      <span>ถูกใจ{p.likeCount > 0 ? ` (${p.likeCount})` : ''}</span>
                    </button>
                    <button type="button" className="post-act-btn" onClick={() => setActivePost(p)}>
                      <Icon name="chat" size={18} />
                      <span>ความคิดเห็น{p.commentCount > 0 ? ` (${p.commentCount})` : ''}</span>
                    </button>
                  </div>

                  {(auth?.isAdmin || canDelete) && (
                    <div className="post-manage">
                      {auth?.isAdmin && (
                        <button type="button" className="btn btn-ghost small" onClick={() => onPin(p)}>
                          {p.is_pinned ? 'เลิกปักหมุด' : '📌 ปักหมุดบนสุด'}
                        </button>
                      )}
                      {canDelete && (
                        <button type="button" className="btn btn-ghost small neg" onClick={() => onDelete(p)}>
                          <Icon name="trash" size={15} />ลบโพสต์
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {composerOpen && (
        <PostComposerSheet
          onClose={() => setComposerOpen(false)}
          onCreated={() => {
            trackEvent('community_post_created')
            if (filter === 'ทั้งหมด') load()
            else setFilter('ทั้งหมด')
          }}
        />
      )}

      {activePost && (
        <PostCommentsSheet
          post={activePost}
          onClose={() => setActivePost(null)}
          onCountChange={(pid, count) => {
            setPosts((prev) => prev?.map((x) => (x.id === pid ? { ...x, commentCount: count } : x)))
          }}
        />
      )}

      {zoomPhoto && (
        <Sheet title={zoomPhoto.author_name} onClose={() => setZoomPhoto(null)}>
          <img src={zoomPhoto.photo_url} alt="" className="prod-photo-full" />
        </Sheet>
      )}
    </section>
  )
}
