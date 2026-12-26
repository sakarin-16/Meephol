import { supabase } from './supabase.js'
import { MONTHS_TH } from './format.js'

export const POST_CATEGORIES = ['ประกาศ', 'ถามปัญหา', 'ความรู้', 'พูดคุย']
export const MEMBER_CATEGORIES = ['ถามปัญหา', 'ความรู้', 'พูดคุย']
export const FILTER_TABS = ['ทั้งหมด', 'ประกาศ', 'ถามปัญหา', 'ความรู้', 'พูดคุย']

export function formatPostTime(iso, now = Date.now()) {
  if (!iso) return ''
  const ms = new Date(iso).getTime()
  if (Number.isNaN(ms)) return ''
  const diff = Math.max(0, Math.floor((now - ms) / 1000))
  if (diff < 60) return 'เมื่อสักครู่'
  if (diff < 3600) return `${Math.floor(diff / 60)} นาทีที่แล้ว`
  if (diff < 86400) return `${Math.floor(diff / 3600)} ชั่วโมงที่แล้ว`
  const d = new Date(ms)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const yr = String(d.getFullYear() + 543).slice(-2)
  return `${d.getDate()} ${MONTHS_TH[d.getMonth()]} ${yr} · ${hh}:${mm}`
}

export function resolveAuthorName(user, gardenName = '', isAdmin = false, profileName = '') {
  if (profileName?.trim()) return profileName.trim()
  const meta = user?.user_metadata?.full_name || user?.user_metadata?.name || ''
  if (isAdmin) return meta.trim() ? `ผู้ดูแล (${meta.trim()})` : 'ผู้ดูแล (มีผล)'
  if (gardenName?.trim() && gardenName.trim() !== 'สวนของฉัน') return gardenName.trim()
  if (meta.trim()) return meta.trim()
  return user?.email?.split('@')[0] || 'ชาวสวนมีผล'
}

export async function checkIsAdmin(userId) {
  if (!supabase || !userId) return false
  const { data, error } = await supabase
    .from('app_admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) return false
  return Boolean(data?.user_id)
}

export async function fetchLatestAnnouncement() {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('community_posts')
    .select('id, body, category, is_pinned, author_name, created_at')
    .or('category.eq.ประกาศ,is_pinned.eq.true')
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return null
  return data || null
}

async function fetchAllPostRefs(table, selectCols, ids, orderCols = ['post_id']) {
  const PAGE = 1000
  const all = []
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select(selectCols).in('post_id', ids)
    if (typeof q.order === 'function') {
      for (const col of orderCols) q = q.order(col, { ascending: true })
    }
    if (typeof q.range === 'function') q = q.range(from, from + PAGE - 1)
    const { data, error } = await q
    if (error) throw error
    if (!data?.length) break
    all.push(...data)
    if (data.length < PAGE || typeof q.range !== 'function') break
  }
  return all
}

export async function fetchPosts({ category = 'ทั้งหมด', userId = null } = {}) {
  if (!supabase) return []
  let q = supabase
    .from('community_posts')
    .select('*')
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(60)
  if (category && category !== 'ทั้งหมด') q = q.eq('category', category)

  const { data: posts, error } = await q
  if (error) throw error
  if (!posts?.length) return []

  const ids = posts.map((p) => p.id)
  const [likes, comments, myLikesRes] = await Promise.all([
    fetchAllPostRefs('community_likes', 'post_id, user_id', ids, ['post_id', 'user_id']),
    fetchAllPostRefs('community_comments', 'id, post_id', ids, ['id']),
    userId
      ? supabase.from('community_likes').select('post_id').in('post_id', ids).eq('user_id', userId)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (myLikesRes?.error) throw myLikesRes.error

  const likeCount = new Map()
  for (const l of likes || []) {
    likeCount.set(l.post_id, (likeCount.get(l.post_id) || 0) + 1)
  }
  const likedByMe = new Set((myLikesRes?.data || []).map((l) => l.post_id))

  const commentCount = new Map()
  for (const c of comments || []) {
    commentCount.set(c.post_id, (commentCount.get(c.post_id) || 0) + 1)
  }

  return posts.map((p) => ({
    ...p,
    likeCount: likeCount.get(p.id) || 0,
    liked: likedByMe.has(p.id),
    commentCount: commentCount.get(p.id) || 0,
  }))
}

export async function createPost({ authorId, authorName, authorAvatar = null, authorIsAdmin = false, category, body, photoUrl = null, isPinned = false }) {
  if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อคลาวด์')
  const { data, error } = await supabase
    .from('community_posts')
    .insert({
      author_id: authorId,
      author_name: authorName,
      author_avatar: authorAvatar || null,
      author_is_admin: Boolean(authorIsAdmin),
      category,
      body: body.trim(),
      photo_url: photoUrl || null,
      is_pinned: Boolean(authorIsAdmin && isPinned),
    })
    .select('*')
    .single()
  if (error) throw error
  return { ...data, likeCount: 0, liked: false, commentCount: 0 }
}

export async function togglePinPost(postId, isPinned) {
  if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อคลาวด์')
  const { error } = await supabase
    .from('community_posts')
    .update({ is_pinned: Boolean(isPinned), updated_at: new Date().toISOString() })
    .eq('id', postId)
  if (error) throw error
}

export async function deletePost(postId) {
  if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อคลาวด์')
  const { error } = await supabase.from('community_posts').delete().eq('id', postId)
  if (error) throw error
}

export async function toggleLikePost(postId, userId, currentlyLiked) {
  if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อคลาวด์')
  if (currentlyLiked) {
    const { error } = await supabase
      .from('community_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userId)
    if (error) throw error
    return false
  }
  const { error } = await supabase
    .from('community_likes')
    .insert({ post_id: postId, user_id: userId })
  if (error) throw error
  return true
}

export async function fetchComments(postId) {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('community_comments')
    .select('*')
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data || []
}

export async function createComment({ postId, authorId, authorName, authorAvatar = null, authorIsAdmin = false, body }) {
  if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อคลาวด์')
  const { data, error } = await supabase
    .from('community_comments')
    .insert({
      post_id: postId,
      author_id: authorId,
      author_name: authorName,
      author_avatar: authorAvatar || null,
      author_is_admin: Boolean(authorIsAdmin),
      body: body.trim(),
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function deleteComment(commentId) {
  if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อคลาวด์')
  const { error } = await supabase.from('community_comments').delete().eq('id', commentId)
  if (error) throw error
}
