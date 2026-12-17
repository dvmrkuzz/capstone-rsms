/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { FileText } from 'lucide-react'
import Skeleton from '../Skeleton'
import { DOC_ICONS } from './types'
import type { DocType } from './types'

function DocTypeGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-5" role="status" aria-busy="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border-2 border-transparent">
          <Skeleton className="w-14 h-14 rounded-xl mb-3" />
          <Skeleton className="h-5 w-3/4 mb-2" />
          <Skeleton className="h-4 w-full mb-1.5" />
          <Skeleton className="h-4 w-2/3" />
          <div className="flex items-center gap-4 mt-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading document types</span>
    </div>
  )
}

function processingLabel(days: number) {
  return `${days} day${days !== 1 ? 's' : ''} processing`
}

interface DocTypeGridProps {
  loading: boolean
  docTypes: DocType[]
  onSelect: (doc: DocType) => void
}

export default function DocTypeGrid({ loading, docTypes, onSelect }: Readonly<DocTypeGridProps>) {
  if (loading) return <DocTypeGridSkeleton />
  return (
    <div className="grid grid-cols-2 gap-5">
      {docTypes.map(doc => {
        const Icon = DOC_ICONS[doc.name] ?? FileText
        return (
          <button key={doc.id} onClick={() => { onSelect(doc) }}
            className="bg-white rounded-2xl p-6 text-left shadow-sm border-2 border-transparent transition-all active:scale-95 hover:border-red-800 hover:shadow-md">
            <div className="w-14 h-14 rounded-xl flex items-center justify-center mb-3"
              style={{ background: '#F5EDED' }}>
              <Icon className="w-7 h-7" style={{ color: '#7B1113' }} />
            </div>
            <p className="font-black text-lg text-gray-800 mb-1">{doc.name}</p>
            {doc.description && (
              <p className="text-sm text-gray-500 line-clamp-2">{doc.description}</p>
            )}
            <div className="flex items-center gap-4 mt-3">
              {doc.processingDays > 0 && (
                <span className="text-xs text-gray-400">
                  {processingLabel(doc.processingDays)}
                </span>
              )}
              {doc.fee > 0 && (
                <span className="text-xs font-semibold" style={{ color: '#7B1113' }}>
                  ₱{Number(doc.fee).toFixed(2)}
                </span>
              )}
            </div>
          </button>
        )
      })}
    </div>
  )
}
