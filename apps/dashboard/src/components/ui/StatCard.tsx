import { Info } from 'lucide-react'

interface StatCardProps {
  label: string
  value: number | string
  icon: React.ReactNode
  accent?: string
  bg?: string
  small?: boolean
  /** Muted sub-line under the label, e.g. "All requests to date". */
  caption?: string
  /** Full explanation shown on hover (adds an info icon). Clarifies what the number counts and as of when. */
  hint?: string
}

export default function StatCard({
  label,
  value,
  icon,
  accent = 'text-gray-800',
  bg = 'bg-gray-50',
  small = false,
  caption,
  hint,
}: StatCardProps) {
  return (
    <div className="relative group bg-white rounded-xl p-5 shadow-sm border border-gray-100 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${bg}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className={`font-black truncate ${accent} ${small ? 'text-lg' : 'text-2xl'}`}>{value}</p>
        <p className="text-sm text-gray-500 flex items-center gap-1">
          {label}
          {hint && <Info className="w-3.5 h-3.5 text-gray-400 shrink-0" aria-hidden="true" />}
        </p>
        {caption && (
          <p className="text-[11px] text-gray-400 mt-0.5 truncate">{caption}</p>
        )}
      </div>

      {hint && (
        <div
          role="tooltip"
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-64 rounded-lg bg-gray-900 text-white text-xs leading-relaxed px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-20 shadow-lg"
        >
          {hint}
          <span className="absolute left-1/2 -translate-x-1/2 top-full border-4 border-transparent border-t-gray-900" />
        </div>
      )}
    </div>
  )
}
