import { useState } from 'react'

// Long announcement text, cut at `limit` characters with a See more / See less toggle.
export default function ExpandableText({ text, limit = 300 }: { text: string; limit?: number }) {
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
