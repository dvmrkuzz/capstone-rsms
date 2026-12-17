/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Search, FileText, ArrowRight, ChevronDown } from 'lucide-react'
import api from '../../lib/api'
import PageHeader from '../../components/ui/PageHeader'
import type { ServiceRequest, RequestStatus } from '../../types'
import Skeleton from '../../components/ui/Skeleton'

const STATUS_COLORS: Record<RequestStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  processing: 'bg-blue-100 text-blue-700',
  forwarded_to_main: 'bg-orange-100 text-orange-700',
  ready_for_pickup: 'bg-teal-100 text-teal-700',
  released: 'bg-green-100 text-green-700',
  cancelled: 'bg-gray-100 text-gray-600',
  rejected: 'bg-red-100 text-red-700',
}

const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: 'New',
  processing: 'Being Processed',
  forwarded_to_main: 'At Main Campus',
  ready_for_pickup: 'Ready for Pickup',
  released: 'Released',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
}

const STATUS_OPTIONS: RequestStatus[] = [
  'pending', 'processing', 'forwarded_to_main', 'ready_for_pickup', 'released', 'cancelled', 'rejected'
]

// Valid next statuses staff can move a request to (mirrors backend rules).
// 'rejected' is handled separately via the reason modal.
const NEXT_STATUSES: Partial<Record<RequestStatus, RequestStatus[]>> = {
  pending: ['processing', 'forwarded_to_main'],
  processing: ['ready_for_pickup', 'forwarded_to_main'],
  forwarded_to_main: ['ready_for_pickup'],
  ready_for_pickup: ['released'],
}

const CAN_REJECT: RequestStatus[] = ['pending', 'processing', 'forwarded_to_main']

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// One-line summary under the tracking number: copies, pages, express, fee, date.
function requestSummary(req: ServiceRequest): string {
  const parts = [plural(req.copies, 'copy', 'copies')]
  if (req.pages) parts.push(plural(req.pages, 'page', 'pages'))
  if (req.isExpress) parts.push('Express')
  if (req.assessedFee != null) parts.push(`₱${Number(req.assessedFee).toFixed(2)}`)
  parts.push(new Date(req.requestedAt).toLocaleDateString())
  return parts.join(' · ')
}

function StatusActions({ req, busy, onSelect }: {
  req: ServiceRequest
  busy: boolean
  onSelect: (value: string) => void
}) {
  const nextOptions = NEXT_STATUSES[req.status] ?? []
  const canReject = CAN_REJECT.includes(req.status)
  if (nextOptions.length === 0 && !canReject) {
    return <span className="text-xs text-gray-400 italic">No action needed</span>
  }
  return (
    <div className="relative inline-block">
      <select
        value=""
        onChange={(e) => { onSelect(e.target.value) }}
        disabled={busy}
        className="appearance-none text-xs font-semibold pl-3 pr-8 py-2 rounded-lg border-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-800 disabled:opacity-50"
        style={{ borderColor: '#7B1113', color: '#7B1113' }}
      >
        <option value="">Change status…</option>
        {nextOptions.map((s) => (
          <option key={s} value={s}>→ {STATUS_LABELS[s]}</option>
        ))}
        {canReject && <option value="rejected">✕ Reject request</option>}
      </select>
      <ChevronDown className="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: '#7B1113' }} />
    </div>
  )
}

function RequestRow({ req, busy, onSelect }: {
  req: ServiceRequest
  busy: boolean
  onSelect: (value: string) => void
}) {
  return (
    <tr className="hover:bg-red-50/30 transition-colors">
      <td className="px-5 py-3">
        <p className="font-mono text-xs text-gray-700">{req.trackingNumber}</p>
        <p className="text-xs text-gray-400 mt-0.5">{requestSummary(req)}</p>
      </td>
      <td className="px-5 py-3 text-gray-700">{req.documentType?.name ?? '—'}</td>
      <td className="px-5 py-3 text-gray-700">
        {req.user ? `${req.user.firstName} ${req.user.lastName}` : (
          <span className="text-xs text-gray-400 italic">Walk-in (Kiosk)</span>
        )}
      </td>
      <td className="px-5 py-3">
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${STATUS_COLORS[req.status]}`}>
          {STATUS_LABELS[req.status]}
        </span>
        {req.status === 'rejected' && req.rejectionReason && (
          <p className="text-xs text-gray-400 mt-1 max-w-48 truncate" title={req.rejectionReason}>
            {req.rejectionReason}
          </p>
        )}
      </td>
      <td className="px-5 py-3">
        <StatusActions req={req} busy={busy} onSelect={onSelect} />
      </td>
    </tr>
  )
}

function FilterChip({ active, onClick, children }: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 rounded-full text-xs font-medium transition"
      style={active
        ? { background: '#7B1113', color: 'white' }
        : { background: '#F3F4F6', color: '#4B5563' }
      }
    >
      {children}
    </button>
  )
}

function Pager({ page, totalPages, total, onPage }: {
  page: number
  totalPages: number
  total: number
  onPage: (update: (p: number) => number) => void
}) {
  return (
    <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
      <span>Page {page} of {totalPages} — {total} total</span>
      <div className="flex gap-2">
        <button onClick={() => { onPage(p => Math.max(1, p - 1)) }} disabled={page === 1}
          className="px-3 py-1 border rounded-lg disabled:opacity-40 hover:bg-gray-50">Previous</button>
        <button onClick={() => { onPage(p => Math.min(totalPages, p + 1)) }} disabled={page === totalPages}
          className="px-3 py-1 border rounded-lg disabled:opacity-40 hover:bg-gray-50">Next</button>
      </div>
    </div>
  )
}

function ConfirmStatusModal({ target, busy, onCancel, onConfirm }: {
  target: { req: ServiceRequest; to: RequestStatus }
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
        <div className="h-1 w-10 rounded mb-4" style={{ background: '#7B1113' }} />
        <h3 className="font-bold text-gray-800 mb-1">Confirm Status Change</h3>
        <p className="text-sm text-gray-500 mb-4 font-mono">{target.req.trackingNumber}</p>
        <div className="flex items-center gap-2 mb-5 text-sm">
          <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[target.req.status]}`}>
            {STATUS_LABELS[target.req.status]}
          </span>
          <ArrowRight className="w-4 h-4 text-gray-400" />
          <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[target.to]}`}>
            {STATUS_LABELS[target.to]}
          </span>
        </div>
        <div className="flex gap-3">
          <button onClick={onCancel}
            className="flex-1 px-4 py-2.5 border border-gray-200 rounded-lg text-sm hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="flex-1 px-4 py-2.5 text-white rounded-lg text-sm disabled:opacity-50"
            style={{ background: '#7B1113' }}
          >
            {busy ? 'Updating...' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  )
}

function RejectModal({ trackingNumber, reason, busy, onReasonChange, onCancel, onReject }: {
  trackingNumber: string
  reason: string
  busy: boolean
  onReasonChange: (reason: string) => void
  onCancel: () => void
  onReject: () => void
}) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
        <div className="h-1 w-10 rounded mb-4" style={{ background: '#7B1113' }} />
        <h3 className="font-bold text-gray-800 mb-1">Reject Request</h3>
        <p className="text-sm text-gray-500 mb-4 font-mono">{trackingNumber}</p>
        <label htmlFor="servicerequests-reject-reason" className="block text-sm font-semibold mb-1.5" style={{ color: '#7B1113' }}>
          Why is this request being rejected? *
        </label>
        <textarea id="servicerequests-reject-reason"
          value={reason}
          onChange={e => { onReasonChange(e.target.value) }}
          rows={3}
          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-800 resize-none"
          placeholder="e.g. Incomplete requirements, unpaid fees..."
        />
        <p className="text-xs text-gray-400 mt-1.5">The student will see this reason when tracking their request.</p>
        <div className="flex gap-3 mt-5">
          <button onClick={onCancel}
            className="flex-1 px-4 py-2.5 border border-gray-200 rounded-lg text-sm hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={onReject}
            disabled={!reason.trim() || busy}
            className="flex-1 px-4 py-2.5 text-white rounded-lg text-sm disabled:opacity-50"
            style={{ background: '#7B1113' }}
          >
            {busy ? 'Rejecting...' : 'Reject Request'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ServiceRequestsPage() {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [rejectTarget, setRejectTarget] = useState<ServiceRequest | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  // Confirmation popup state
  const [confirmTarget, setConfirmTarget] = useState<{ req: ServiceRequest; to: RequestStatus } | null>(null)

    const { data, isLoading } = useQuery({
    queryKey: ['service-requests', statusFilter, page],
    queryFn: () =>
      api.get('/service-requests', {
        params: { page, limit: 15, ...(statusFilter && { status: statusFilter }) },
      }).then(r => r.data),
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status, rejectionReason }: { id: string; status: RequestStatus; rejectionReason?: string }) =>
      api.patch(`/service-requests/${id}/status`, { status, rejectionReason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['service-requests'] })
      void queryClient.invalidateQueries({ queryKey: ['requests-summary'] })
      setRejectTarget(null)
      setRejectionReason('')
      setConfirmTarget(null)
    },
  })

  // Handle dropdown selection
  const handleSelect = (req: ServiceRequest, value: string) => {
    if (!value) return
    if (value === 'rejected') {
      setRejectTarget(req)
    } else {
      setConfirmTarget({ req, to: value as RequestStatus })
    }
  }

  return (
    <div className="space-y-5">

      <PageHeader
        icon={FileText}
        title="Service Requests"
        subtitle="Use the dropdown in the Update Status column to move a request forward."
      />

      {/* Workflow guide */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-2 flex-wrap text-xs text-gray-500">
        <span className="font-semibold text-gray-600">How it flows:</span>
        <span className="px-2 py-1 rounded-full bg-amber-100 text-amber-700 font-medium">New</span>
        <ArrowRight className="w-3 h-3 text-gray-300" />
        <span className="px-2 py-1 rounded-full bg-blue-100 text-blue-700 font-medium">Being Processed</span>
        <ArrowRight className="w-3 h-3 text-gray-300" />
        <span className="px-2 py-1 rounded-full bg-teal-100 text-teal-700 font-medium">Ready for Pickup</span>
        <ArrowRight className="w-3 h-3 text-gray-300" />
        <span className="px-2 py-1 rounded-full bg-green-100 text-green-700 font-medium">Released</span>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value) }}
            placeholder="Search by tracking number..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-800"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <FilterChip active={statusFilter === ''} onClick={() => { setStatusFilter(''); setPage(1) }}>
            All Statuses
          </FilterChip>
          {STATUS_OPTIONS.map(s => (
            <FilterChip key={s} active={statusFilter === s} onClick={() => { setStatusFilter(s); setPage(1) }}>
              {STATUS_LABELS[s]}
            </FilterChip>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100">
              <tr style={{ background: '#F9F0F0' }}>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Tracking #</th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Document</th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Student</th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Status</th>
                <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading ? (
                <>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} aria-busy="true">
                    <td className="px-4 py-3"><Skeleton className="h-4 w-32" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-36" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-16" /></td>
                    </tr>
                  ))}
                </>
              ) : data?.data?.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-10 text-gray-400">No requests found</td></tr>
              ) : (
                data?.data
                  ?.filter((r: ServiceRequest) =>
                    !search || r.trackingNumber.toLowerCase().includes(search.toLowerCase())
                  )
                  .map((req: ServiceRequest) => (
                    <RequestRow
                      key={req.id}
                      req={req}
                      busy={updateStatus.isPending}
                      onSelect={(value) => { handleSelect(req, value) }}
                    />
                  ))
              )}
            </tbody>
          </table>
        </div>

        {data && data.totalPages > 1 && (
          <Pager page={page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
        )}
      </div>

      {/* Confirmation popup for normal status changes */}
      {confirmTarget && (
        <ConfirmStatusModal
          target={confirmTarget}
          busy={updateStatus.isPending}
          onCancel={() => { setConfirmTarget(null) }}
          onConfirm={() => { updateStatus.mutate({ id: confirmTarget.req.id, status: confirmTarget.to }) }}
        />
      )}

      {/* Reject reason modal */}
      {rejectTarget && (
        <RejectModal
          trackingNumber={rejectTarget.trackingNumber}
          reason={rejectionReason}
          busy={updateStatus.isPending}
          onReasonChange={setRejectionReason}
          onCancel={() => { setRejectTarget(null); setRejectionReason('') }}
          onReject={() => { updateStatus.mutate({ id: rejectTarget.id, status: 'rejected', rejectionReason }) }}
        />
      )}
    </div>
  )
}