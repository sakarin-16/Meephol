import { useEffect, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { useUi } from '../../components/ui.jsx'
import { useGarden } from '../../db/hooks.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { createComment, deleteComment, fetchComments, formatPostTime, resolveAuthorName } from '../../lib/community.js'

export default function PostCommentsSheet({ post, onCountChange, onClose }) {
  const auth = useAuth()
  const garden = useGarden()
  const ui = useUi()
  const [comments, setComments] = useState(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let alive = true
    fetchComments(post.id)
      .then((rows) => { if (alive) setComments(rows) })
      .catch(() => { if (alive) setComments([]) })
    return () => { alive = false }
  }, [post.id])

  const send = async (e) => {
    e.preventDefault()
    if (!auth?.user) {
      auth?.openAuth?.()
      return
    }
    if (!text.trim()) return
    setSending(true)
    try {
      const authorName = resolveAuthorName(auth.user, garden?.name, auth.isAdmin, auth.displayName)
      const c = await createComment({
        postId: post.id,
        authorId: auth.user.id,
        authorName,
        authorAvatar: auth.avatarUrl || null,
        authorIsAdmin: auth.isAdmin,
        body: text,
      })
      setComments((prev) => {
        const next = [...(prev || []), c]
        onCountChange?.(post.id, next.length)
        return next
      })
      setText('')
    } catch (err) {
      ui.toast(err?.message || 'ส่งความคิดเห็นไม่สำเร็จ')
    } finally {
      setSending(false)
    }
  }

  const remove = async (c) => {
    const ok = await ui.confirm({ title: 'ลบความคิดเห็นนี้?', ok: 'ลบ', danger: true })
    if (!ok) return
    try {
      await deleteComment(c.id)
      setComments((prev) => {
        const next = (prev || []).filter((x) => x.id !== c.id)
        onCountChange?.(post.id, next.length)
        return next
      })
    } catch {
      ui.toast('ลบความคิดเห็นไม่สำเร็จ')
    }
  }

  return (
    <Sheet
      title={`ความคิดเห็น (${comments ? comments.length : post.commentCount})`}
      onClose={onClose}
      footer={
        auth?.user ? (
          <form className="comment-form" onSubmit={send}>
            <input
              className="input grow"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="เขียนความคิดเห็นหรือคำแนะนำ..."
              maxLength={1500}
            />
            <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()}>
              {sending ? '...' : 'ส่ง'}
            </button>
          </form>
        ) : (
          <button type="button" className="btn btn-primary btn-block btn-lg" onClick={() => auth?.openAuth?.()}>
            เข้าสู่ระบบฟรี เพื่อแสดงความคิดเห็น
          </button>
        )
      }
    >
      <div className="comment-origin">
        <div className="row">
          <b>{post.author_name}</b>
          {post.author_is_admin && <span className="badge">แอดมิน</span>}
          <span className="small muted">{formatPostTime(post.created_at)}</span>
        </div>
        <p className="post-body">{post.body}</p>
        {post.photo_url && <img src={post.photo_url} alt="" className="prod-photo-full" />}
      </div>

      {comments === null ? (
        <p className="small muted empty">กำลังโหลดความคิดเห็น...</p>
      ) : comments.length === 0 ? (
        <p className="small muted empty">ยังไม่มีความคิดเห็น เป็นคนแรกที่ร่วมพูดคุยได้เลย</p>
      ) : (
        <div className="comment-list">
          {comments.map((c) => {
            const canDel = Boolean(auth?.user && (auth.user.id === c.author_id || auth.isAdmin))
            return (
              <div key={c.id} className={`comment-item ${c.author_is_admin ? 'admin' : ''}`}>
                <div className="row">
                  {c.author_avatar ? (
                    <img src={c.author_avatar} alt="" className="comment-avatar-img" />
                  ) : (
                    <span className={`comment-avatar ${c.author_is_admin ? 'admin' : ''}`} aria-hidden="true">
                      {(c.author_name || 'ช').trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                  <b className="small">{c.author_name}</b>
                  {c.author_is_admin && <span className="badge">แอดมิน</span>}
                  <span className="small muted grow">{formatPostTime(c.created_at)}</span>
                  {canDel && (
                    <button type="button" className="icon-btn comment-del" aria-label="ลบความคิดเห็น" onClick={() => remove(c)}>
                      <Icon name="trash" size={16} />
                    </button>
                  )}
                </div>
                <p className="comment-body">{c.body}</p>
              </div>
            )
          })}
        </div>
      )}
    </Sheet>
  )
}
