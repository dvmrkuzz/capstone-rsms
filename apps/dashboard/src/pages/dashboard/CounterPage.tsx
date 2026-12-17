/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle, Users, Clock, Hash, SkipForward, Undo2 } from 'lucide-react'
import api from '../../lib/api'
import PageHeader from '../../components/ui/PageHeader'
import Skeleton from '../../components/ui/Skeleton'

interface QueueVisitor {
  id: string
  queueNumber: string
  visitorName: string
  studentId?: string
  purpose: 'document_request' | 'pick_up'
  visitorType?: 'student' | 'alumni' | 'non_student'
  trackingNumber?: string
  documentTypeName?: string | null
  timeIn: string
  queueStatus: 'waiting' | 'skipped' | 'served'
  recallCount: number
}

const VISITOR_TYPE_LABELS: Record<string, string> = {
  student: 'Student',
  alumni: 'Alumni',
  non_student: 'Non-Student',
}

function purposeText(v: QueueVisitor): string {
  if (v.purpose !== 'document_request') return 'Pick Up'
  return v.documentTypeName ? `Document Request — ${v.documentTypeName}` : 'Document Request'
}

const describe = (v: QueueVisitor) =>
  [VISITOR_TYPE_LABELS[v.visitorType ?? 'non_student'], purposeText(v)].join(' · ')

function NowServingPanel({ loading, visitor, serving, skipping, onServe, onSkip }: {
  loading: boolean
  visitor: QueueVisitor | null
  serving: boolean
  skipping: boolean
  onServe: (id: string) => void
  onSkip: (id: string) => void
}) {
  if (loading) {
    return (
      <div className="py-10 flex flex-col items-center" role="status" aria-busy="true">
        <Skeleton className="h-4 w-28 mb-4" />
        <Skeleton className="h-20 w-48 mb-4 rounded-xl" />
        <Skeleton className="h-4 w-40" />
        <span className="sr-only">Loading queue</span>
      </div>
    )
  }
  if (!visitor) {
    return (
      <div className="py-10">
        <Users className="w-12 h-12 text-gray-200 mx-auto mb-3" />
        <p className="text-xl font-bold text-gray-400">No one is waiting</p>
        <p className="text-sm text-gray-400 mt-1">
          New kiosk check-ins will appear here automatically.
        </p>
      </div>
    )
  }
  const busy = serving || skipping
  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-widest text-gray-400 mb-2">Now Serving</p>
      <p className="text-7xl font-black mb-3" style={{ color: '#7B1113' }}>
        {visitor.queueNumber}
      </p>
      <p className="text-2xl font-bold text-gray-800">{visitor.visitorName}</p>
      {visitor.studentId && (
        <p className="text-sm text-gray-400 mt-0.5">{visitor.studentId}</p>
      )}
      <p className="text-sm text-gray-500 mt-2">{describe(visitor)}</p>
      {visitor.trackingNumber && (
        <p className="text-xs text-gray-400 font-mono mt-1">{visitor.trackingNumber}</p>
      )}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={() => { onServe(visitor.id) }}
          disabled={busy}
          className="inline-flex items-center gap-2 px-10 py-4 rounded-xl text-white text-lg font-bold disabled:opacity-50 transition hover:opacity-90"
          style={{ background: '#7B1113' }}
        >
          <CheckCircle className="w-6 h-6" />
          {serving ? 'Saving...' : 'Done — Call Next'}
        </button>
        <button
          onClick={() => { onSkip(visitor.id) }}
          disabled={busy}
          title="The number was called but the visitor is not present"
          className="inline-flex items-center gap-2 px-6 py-4 rounded-xl border-2 border-gray-200 text-gray-600 text-base font-bold disabled:opacity-50 transition hover:bg-gray-50"
        >
          <SkipForward className="w-5 h-5" />
          {skipping ? 'Skipping...' : 'Not Present — Skip'}
        </button>
      </div>
    </>
  )
}

function SkippedRow({ visitor: v, recalling, onRecall }: {
  visitor: QueueVisitor
  recalling: boolean
  onRecall: () => void
}) {
  const alreadyRecalled = v.recallCount >= 1
  return (
    <div className="px-5 py-3 flex items-center justify-between hover:bg-amber-50/40 transition">
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1 font-black text-gray-700">
          <Hash className="w-3.5 h-3.5 text-gray-400" />
          {v.queueNumber}
        </span>
        <span className="text-sm text-gray-700">{v.visitorName}</span>
        {v.recallCount > 0 && (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
            recalled once
          </span>
        )}
      </div>
      <button
        onClick={onRecall}
        disabled={recalling || alreadyRecalled}
        title={
          alreadyRecalled
            ? 'Already recalled once — the visitor must register again'
            : 'The visitor has come back: return this number to the queue'
        }
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-gray-200 text-xs font-bold text-gray-600 disabled:opacity-40 transition hover:bg-gray-50"
      >
        <Undo2 className="w-3.5 h-3.5" />
        Return to Queue
      </button>
    </div>
  )
}

export default function CounterPage() {
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['visitors-queue-today'],
    queryFn: () => api.get('/visitors/queue/today').then(r => r.data),
    refetchInterval: 5000,
  })

  const markServed = useMutation({
    mutationFn: (id: string) => api.patch(`/visitors/${id}/serve`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['visitors-queue-today'] })
      void queryClient.invalidateQueries({ queryKey: ['visitors-list'] })
    },
  })

  const skipVisitor = useMutation({
    mutationFn: (id: string) => api.patch(`/visitors/${id}/skip`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['visitors-queue-today'] })
      void queryClient.invalidateQueries({ queryKey: ['visitors-list'] })
    },
  })

  const recallVisitor = useMutation({
    mutationFn: (id: string) => api.patch(`/visitors/${id}/recall`, {}),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['visitors-queue-today'] })
      void queryClient.invalidateQueries({ queryKey: ['visitors-list'] })
    },
  })

  const all: QueueVisitor[] = data?.queue ?? []
  const waiting = all.filter((v) => v.queueStatus === 'waiting')
  const skipped = all.filter((v) => v.queueStatus === 'skipped')
  const nowServing = waiting.at(0) ?? null
  const nextUp = waiting.slice(1, 6)

  return (
    <div className="space-y-5">

      <PageHeader
        title="Counter"
        subtitle="Serve visitors one at a time — updates automatically"
        action={
          <div className="flex gap-6 text-right">
            <div>
              <p className="text-2xl font-black">{data?.waiting ?? 0}</p>
              <p className="text-white/70 text-xs flex items-center gap-1 justify-end"><Clock className="w-3 h-3" /> Waiting</p>
            </div>
            <div>
              <p className="text-2xl font-black">{data?.served ?? 0}</p>
              <p className="text-white/70 text-xs flex items-center gap-1 justify-end"><CheckCircle className="w-3 h-3" /> Served</p>
            </div>
          </div>
        }
      />

      {/* Now Serving Card */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
        <NowServingPanel
          loading={isLoading}
          visitor={nowServing}
          serving={markServed.isPending}
          skipping={skipVisitor.isPending}
          onServe={(id) => { markServed.mutate(id) }}
          onSkip={(id) => { skipVisitor.mutate(id) }}
        />
      </div>

      {/* Next Up */}
      {nextUp.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100">
            <h2 className="font-bold text-gray-800 text-sm">Next Up</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {nextUp.map((v) => (
              <div key={v.id} className="px-5 py-3 flex items-center justify-between hover:bg-red-50/30 transition">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-black text-gray-700">
                    <Hash className="w-3.5 h-3.5 text-gray-400" />
                    {v.queueNumber}
                  </span>
                  <span className="text-sm text-gray-700">{v.visitorName}</span>
                </div>
                <span className="text-xs text-gray-400">{describe(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Skipped — visitors who were called but were not present */}
      {skipped.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-bold text-gray-800 text-sm">Skipped — not present when called</h2>
            <span className="text-xs text-gray-400">{skipped.length}</span>
          </div>
          <div className="divide-y divide-gray-50">
            {skipped.map((v) => (
              <SkippedRow
                key={v.id}
                visitor={v}
                recalling={recallVisitor.isPending}
                onRecall={() => { recallVisitor.mutate(v.id) }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}