import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Shield } from 'lucide-react'
import api from '../../lib/api'
import PageHeader from '../../components/ui/PageHeader'

// The fields of an audit log row this page shows.
interface AuditLogRow {
  id: string
  action: string
  createdAt: string
  description?: string | null
  entityName?: string | null
  user: { firstName: string; lastName: string } | null
}

const ACTION_COLORS: Partial<Record<string, string>> = {
  create: 'bg-green-100 text-green-700',
  update: 'bg-blue-100 text-blue-700',
  delete: 'bg-red-100 text-red-700',
  login: 'bg-purple-100 text-purple-700',
  logout: 'bg-gray-100 text-gray-600',
  approve: 'bg-teal-100 text-teal-700',
  reject: 'bg-red-100 text-red-700',
  release: 'bg-green-100 text-green-700',
  export: 'bg-amber-100 text-amber-700',
}

export default function AuditLogsPage() {
  const [page, setPage] = useState(1)
  const [actionFilter, setActionFilter] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page, actionFilter],
    queryFn: () =>
      api.get('/audit', {
        params: { page, limit: 20, ...(actionFilter && { action: actionFilter }) },
      }).then(r => r.data),
  })

  return (
    <div className="space-y-5">

      <PageHeader
        icon={Shield}
        title="Audit Logs"
        subtitle="Complete system activity trail — who did what, and when"
      />

      {/* Filter */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex gap-2 flex-wrap">
        {['', 'create', 'update', 'delete', 'login', 'approve', 'reject', 'release'].map(action => (
          <button
            key={action}
            onClick={() => { setActionFilter(action); setPage(1) }}
            className="px-3 py-1.5 rounded-full text-xs font-medium transition"
            style={actionFilter === action
              ? { background: '#7B1113', color: 'white' }
              : { background: '#F3F4F6', color: '#4B5563' }
            }
          >
            {action === '' ? 'All Actions' : action.charAt(0).toUpperCase() + action.slice(1)}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-100">
            <tr style={{ background: '#F9F0F0' }}>
              <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Timestamp</th>
              <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>User</th>
              <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Action</th>
              <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Entity</th>
              <th className="text-left px-5 py-3 font-semibold text-xs uppercase tracking-wide" style={{ color: '#7B1113' }}>Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? (
              <tr><td colSpan={5} className="text-center py-10 text-gray-400">Loading...</td></tr>
            ) : data?.data?.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-10 text-gray-400">No audit logs found</td></tr>
            ) : (
              data?.data?.map((log: AuditLogRow) => (
                <tr key={log.id} className="hover:bg-red-50/30 transition">
                  <td className="px-5 py-3 text-xs text-gray-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-gray-700 text-sm">
                    {log.user
                      ? `${log.user.firstName} ${log.user.lastName}`
                      : <span className="text-gray-400 text-xs">System</span>
                    }
                  </td>
                  <td className="px-5 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${ACTION_COLORS[log.action] ?? 'bg-gray-100 text-gray-600'}`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-gray-600 capitalize text-xs">
                    {log.entityName?.replace('_', ' ')}
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs max-w-xs truncate">
                    {log.description}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {data && data.totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between text-sm text-gray-500">
            <span>Page {page} of {data.totalPages} — {data.total} total entries</span>
            <div className="flex gap-2">
              <button onClick={() => { setPage(p => Math.max(1, p - 1)) }} disabled={page === 1}
                className="px-3 py-1 border rounded-lg disabled:opacity-40 hover:bg-gray-50">Previous</button>
              <button onClick={() => { setPage(p => Math.min(data.totalPages, p + 1)) }} disabled={page === data.totalPages}
                className="px-3 py-1 border rounded-lg disabled:opacity-40 hover:bg-gray-50">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}