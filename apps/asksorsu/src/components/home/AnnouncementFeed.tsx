import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Megaphone, ArrowRight, Clock, Pin } from 'lucide-react'
import type { Announcement } from '../../types'
import ImageGallery from '../ImageGallary'

const timeAgo = (date: string): string => {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  const hrs = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (mins < 60) return `${mins}m ago`
  if (hrs < 24) return `${hrs}h ago`
  if (days < 7) return `${days}d ago`
  return new Date(date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
}

const TARGET_COLORS: Record<string, string> = {
  all: 'bg-blue-100 text-blue-700',
  students: 'bg-green-100 text-green-700',
  staff: 'bg-purple-100 text-purple-700',
  kiosk: 'bg-amber-100 text-amber-700',
}

const TARGET_LABELS: Record<string, string> = {
  all: 'General',
  students: 'Students',
  staff: 'Staff',
  kiosk: 'Campus',
}

const getImages = (a: Announcement): string[] => {
  const list: string[] = []
  if (a.imageBase64List) {
    try { list.push(...JSON.parse(a.imageBase64List)) } catch { /* ignore */ }
  }
  if (a.imageBase64) list.push(a.imageBase64)
  return list
}

function ExpandableText({ text, limit = 300 }: { text: string; limit?: number }) {
  const [expanded, setExpanded] = useState(false)
  const isLong = text.length > limit
  const shown = expanded || !isLong ? text : text.slice(0, limit) + '...'
  return (
    <div>
      <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{shown}</p>
      {isLong && (
        <button
          onClick={() => { setExpanded(!expanded) }}
          className="text-xs font-semibold mt-1 hover:underline"
          style={{ color: '#7B1113' }}
        >
          {expanded ? 'See less' : 'See more'}
        </button>
      )}
    </div>
  )
}

function FeedSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map(i => (
        <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 animate-pulse">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-gray-200" />
            <div className="space-y-2 flex-1">
              <div className="h-3 w-32 bg-gray-200 rounded" />
              <div className="h-2 w-20 bg-gray-100 rounded" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-4 w-3/4 bg-gray-200 rounded" />
            <div className="h-3 w-full bg-gray-100 rounded" />
            <div className="h-3 w-2/3 bg-gray-100 rounded" />
          </div>
        </div>
      ))}
    </div>
  )
}

function EmptyFeed() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-16 text-center">
      <Megaphone className="w-14 h-14 text-gray-200 mx-auto mb-3" />
      <p className="font-semibold text-gray-500">No posts yet</p>
      <p className="text-sm text-gray-400 mt-1">Registrar announcements will appear here</p>
    </div>
  )
}

interface AnnouncementPostProps {
  a: Announcement
  index: number
}

// One announcement card in the feed.
function AnnouncementPost({ a, index }: Readonly<AnnouncementPostProps>) {
  return (
    <div
      className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition">

      {/* Post Header */}
      <div className="px-5 sm:px-6 pt-5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-white font-bold text-sm"
              style={{ background: 'linear-gradient(135deg, #7B1113, #A01515)' }}>
              R
            </div>
            <div>
              <p className="font-bold text-gray-800 text-sm">Registrar&apos;s Office</p>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                <Clock className="w-3 h-3 text-gray-400" />
                <span className="text-xs text-gray-400">{timeAgo(a.createdAt)}</span>
                <span className="text-gray-300">·</span>
                <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${TARGET_COLORS[a.target]}`}>
                  {TARGET_LABELS[a.target]}
                </span>
              </div>
            </div>
          </div>
          {index === 0 && (
            <div className="flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full shrink-0"
              style={{ background: '#F9F0F0', color: '#7B1113' }}>
              <Pin className="w-3 h-3" />
              Latest
            </div>
          )}
        </div>

        <div className="mt-4">
          <h3 className="font-bold text-gray-800 mb-1.5 text-base">{a.title}</h3>
          <ExpandableText text={a.content} />
        </div>

        <ImageGallery images={getImages(a)} alt={a.title} />
        
        {a.expiresAt && (
          <div className="mt-3 flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 px-3 py-1.5 rounded-lg w-fit">
            <Clock className="w-3 h-3" />
            Valid until {new Date(a.expiresAt).toLocaleDateString('en-PH', {
              month: 'long', day: 'numeric', year: 'numeric'
            })}
          </div>
        )}
      </div>

      {/* Post Footer */}
      <div className="px-5 sm:px-6 py-3 border-t border-gray-50 flex items-center justify-between">
        <span className="text-xs text-gray-400">
          {new Date(a.createdAt).toLocaleDateString('en-PH', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
          })}
        </span>
        <div className="flex items-center gap-1 text-xs font-medium"
          style={{ color: '#7B1113' }}>
          <Megaphone className="w-3 h-3" />
          Official Post
        </div>
      </div>
    </div>
  )
}

interface AnnouncementFeedProps {
  announcements: Announcement[] | undefined
  isLoading: boolean
}

// "Registrar Updates" column: loading skeleton, empty state or the list of posts.
export default function AnnouncementFeed({ announcements, isLoading }: Readonly<AnnouncementFeedProps>) {
  let body
  if (isLoading) body = <FeedSkeleton />
  else if (!announcements?.length) body = <EmptyFeed />
  else body = announcements.map((a, index) => <AnnouncementPost key={a.id} a={a} index={index} />)
  return (
    <div className="flex-1 min-w-0 space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-bold text-gray-800 text-lg">Registrar Updates</h2>
        <NavLink to="/announcements"
          className="text-xs font-semibold hover:underline flex items-center gap-1"
          style={{ color: '#7B1113' }}>
          See all <ArrowRight className="w-3 h-3" />
        </NavLink>
      </div>
      {body}
    </div>
  )
}
