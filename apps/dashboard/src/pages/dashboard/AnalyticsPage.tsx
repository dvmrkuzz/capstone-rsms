import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { BarChart2, TrendingUp, FileText, Calendar, Sparkles, Loader2, Printer } from 'lucide-react'
import api from '../../lib/api'
import PageHeader from '../../components/ui/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { useAuthStore } from '../../store/auth.store'
import Skeleton from '../../components/ui/Skeleton'

const STATUS_COLORS: Partial<Record<string, string>> = {
  pending: '#F59E0B',
  processing: '#3B82F6',
  ready: '#8B5CF6',
  released: '#10B981',
  cancelled: '#6B7280',
  rejected: '#EF4444',
}

// The parts of GET /analytics this page reads.
interface AnalyticsData {
  requestStats?: {
    total: number
    completionRate: number
    pendingRate: number
    byStatus: Partial<Record<string, number>>
  }
  documentStats?: { name: string; count: number; released: number }[]
  visitorStats?: { total: number; today: number }
  peakDays?: {
    byWeekday?: { day: string; count: number }[]
    peakDate?: { date: string; count: number } | null
  }
  monthlyTrend?: { month: string; requests: number; released: number }[]
}

type AnalyticsSummary = ReturnType<typeof summarize>

// Derived figures for the summary cards, charts and printable report.
// Every figure is an all-time aggregate from the backend (no date filter).
function summarize(analytics: AnalyticsData | undefined) {
  const { requestStats, documentStats, visitorStats, peakDays, monthlyTrend } = analytics ?? {}

  const statusPieData = requestStats
    ? Object.entries(requestStats.byStatus)
        .filter(([, v]) => (v ?? 0) > 0)
        .map(([name, value]) => ({ name, value: value ?? 0 }))
    : []

  // Percentage per status, used in the legend and tooltip so no labels float over the chart.
  const statusTotal = statusPieData.reduce((s, d) => s + d.value, 0)
  const statusPct: Partial<Record<string, number>> = Object.fromEntries(
    statusPieData.map((d) => [d.name, statusTotal > 0 ? Math.round((d.value / statusTotal) * 100) : 0]),
  )

  const topDoc = documentStats?.at(0)
  const peak = peakDays?.byWeekday?.at(0)
  const peakDate = peakDays?.peakDate
  const peakDateLabel = peakDate
    ? new Date(`${peakDate.date}T00:00:00`).toLocaleDateString('en-PH', {
        year: 'numeric', month: 'short', day: 'numeric',
      })
    : null

  return {
    statusPieData,
    statusPct,
    topDoc,
    topDocument: topDoc?.name ?? '—',
    peak,
    peakDay: peak?.day ?? '—',
    peakDate,
    peakDateLabel,
    totalReq: requestStats?.total ?? 0,
    releasedCount: requestStats?.byStatus.released ?? 0,
    completionRate: requestStats?.completionRate ?? 0,
    pendingRate: requestStats?.pendingRate ?? 0,
    pendingCount: requestStats?.byStatus.pending ?? 0,
    visitorsTotal: visitorStats?.total ?? 0,
    visitorsToday: visitorStats?.today ?? 0,
    documentChartData: documentStats?.slice(0, 6) ?? [],
    monthlyTrend: monthlyTrend ?? [],
  }
}

function describeTopDocument(topDoc: AnalyticsSummary['topDoc']): string {
  return topDoc
    ? `Most-requested document across all records. ${topDoc.name}: ${topDoc.count} total request(s), of which ${topDoc.released} released. All time.`
    : 'Most-requested document across all records (all time).'
}

function describePeak({ peak, peakDate, peakDateLabel }: AnalyticsSummary): string {
  if (!peak) {
    return 'The weekday with the most requests across all records. This is an all-time weekday pattern, not a specific week.'
  }
  const busiestDay =
    peakDate && peakDateLabel
      ? ` The single busiest day so far was ${peakDateLabel}, with ${peakDate.count} request(s).`
      : ''
  return `${peak.day} is the busiest weekday across all records, with ${peak.count} request(s) filed on ${peak.day}s in total. This is an all-time weekday pattern, not a specific week.${busiestDay}`
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <Skeleton className="h-3 w-24 mb-3" />
            <Skeleton className="h-8 w-20" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <Skeleton className="h-4 w-40 mb-4" />
            <Skeleton className="h-56 w-full rounded-xl" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading analytics</span>
    </div>
  )
}

function GenerateReportButton({ pending, onClick }: Readonly<{ pending: boolean; onClick: () => void }>) {
  return (
    <button
      onClick={() => { onClick() }}
      disabled={pending}
      className="flex items-center gap-2 px-4 py-2.5 bg-white rounded-lg text-sm font-semibold shadow-sm hover:bg-gray-50 transition"
      style={{ color: '#7B1113' }}
    >
      {pending
        ? <Loader2 className="w-4 h-4 animate-spin" />
        : <Sparkles className="w-4 h-4" />
      }
      {pending ? 'Generating...' : 'Generate AI Report'}
    </button>
  )
}

interface StatusPieCardProps {
  data: { name: string; value: number }[]
  pct: Partial<Record<string, number>>
}

function StatusPieCard({ data, pct }: Readonly<StatusPieCardProps>) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <h3 className="font-bold text-gray-800 mb-4">Requests by Status</h3>
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="45%"
            innerRadius={52}
            outerRadius={82}
            paddingAngle={2}
            dataKey="value"
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? '#9CA3AF'} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, name) => [
              `${value} request${value === 1 ? '' : 's'} · ${pct[String(name)] ?? 0}%`,
              String(name),
            ]}
          />
          <Legend
            iconSize={10}
            verticalAlign="bottom"
            height={46}
            formatter={(value) => `${value} ${pct[String(value)] ?? 0}%`}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

interface AiReportCardProps {
  report: string
  reportDate: string
  totalReq: number
  completionRate: number
  pendingCount: number
  visitorsTotal: number
}

function AiReportCard({ report, reportDate, totalReq, completionRate, pendingCount, visitorsTotal }: Readonly<AiReportCardProps>) {
  return (
    <div id="printable-report" className="bg-white rounded-xl border shadow-sm overflow-hidden">
      {/* Header banner */}
      <div
        className="px-5 py-4 flex items-center justify-between gap-3"
        style={{ background: 'linear-gradient(135deg, #7B1113 0%, #A01515 100%)' }}
      >
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-white" />
          <div>
            <p className="font-bold text-white text-sm">AI-Generated Narrative Report</p>
            <p className="text-white/60 text-xs">Registrar&apos;s Office · SorSU Bulan · {reportDate}</p>
          </div>
        </div>
        <button
          onClick={() => { window.print() }}
          className="no-print flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white rounded-lg px-3 py-1.5 text-xs font-semibold transition"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF
        </button>
      </div>
      <div className="h-0.5 w-full" style={{ background: 'linear-gradient(90deg, #C9A84C, #F0D080, #C9A84C)' }} />

      {/* Highlighted key metrics */}
      <div className="grid grid-cols-4 gap-3 px-6 pt-5">
        <div className="rounded-lg p-3 text-center" style={{ background: '#F9F0F0' }}>
          <p className="text-2xl font-black" style={{ color: '#7B1113' }}>{totalReq}</p>
          <p className="text-xs text-gray-500 mt-0.5">Total Requests (all time)</p>
        </div>
        <div className="rounded-lg p-3 text-center bg-green-50">
          <p className="text-2xl font-black text-green-700">{completionRate}%</p>
          <p className="text-xs text-gray-500 mt-0.5">Completion Rate (released ÷ total)</p>
        </div>
        <div className="rounded-lg p-3 text-center bg-amber-50">
          <p className="text-2xl font-black text-amber-600">{pendingCount}</p>
          <p className="text-xs text-gray-500 mt-0.5">Pending</p>
        </div>
        <div className="rounded-lg p-3 text-center bg-blue-50">
          <p className="text-2xl font-black text-blue-700">{visitorsTotal}</p>
          <p className="text-xs text-gray-500 mt-0.5">Visitors Logged</p>
        </div>
      </div>

      {/* Narrative */}
      <div className="px-6 py-5">
        <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed whitespace-pre-line">
          {report}
        </div>
        <p className="text-xs text-gray-400 mt-6 pt-4 border-t">
          Generated by the RSMS analytics assistant (Claude) on {reportDate}. Figures are drawn directly from the system database.
        </p>
      </div>
    </div>
  )
}

export default function AnalyticsPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin'
  const [aiReport, setAiReport] = useState<string | null>(null)

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['analytics-full'],
    queryFn: () => api.get<AnalyticsData>('/analytics').then(r => r.data),
  })

  const generateReport = useMutation({
    mutationFn: () => api.post('/analytics/generate-report').then(r => r.data),
    onSuccess: (data) => { setAiReport(data.report) },
  })

  if (isLoading) return <AnalyticsSkeleton />

  const summary = summarize(analytics)
  const {
    statusPieData, statusPct, topDocument, topDoc, peakDay, peakDateLabel,
    totalReq, releasedCount, completionRate, pendingRate, pendingCount,
    visitorsTotal, visitorsToday, documentChartData, monthlyTrend,
  } = summary
  const peakHint = describePeak(summary)

  const reportDate = new Date().toLocaleDateString('en-PH', {
    year: 'numeric', month: 'long', day: 'numeric',
  })

  return (
    <div className="space-y-5">
      {/* Print stylesheet: only the report prints */}
      <style>{`
        @media print {
          @page { size: A4; margin: 18mm; }
          body * { visibility: hidden; }
          #printable-report, #printable-report * { visibility: visible; }
          #printable-report {
            position: absolute; left: 0; top: 0; width: 100%;
            color: #000; background: #fff;
          }
          .no-print { display: none !important; }
        }
      `}</style>

      <PageHeader
        title="Analytics & Reports"
        subtitle="Registrar's Office — operational statistics"
        action={
          isAdmin && (
            <GenerateReportButton pending={generateReport.isPending} onClick={() => { generateReport.mutate() }} />
          )
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 no-print">
        <StatCard
          icon={<FileText className="w-6 h-6" style={{ color: '#7B1113' }} />}
          bg="bg-[#F9F0F0]"
          value={totalReq}
          label="Total Requests"
          caption="All requests to date"
          hint={`Cumulative number of document requests ever filed, across all statuses, as of ${reportDate}.`}
        />
        <StatCard
          icon={<TrendingUp className="w-6 h-6 text-green-600" />}
          bg="bg-green-50"
          value={`${completionRate}%`}
          label="Completion Rate"
          caption="Released ÷ all requests"
          hint={`Share of all requests that reached the Released status: ${releasedCount} of ${totalReq} requests, all time.`}
        />
        <StatCard
          icon={<BarChart2 className="w-6 h-6 text-blue-600" />}
          bg="bg-blue-50"
          value={topDocument}
          label="Top Document"
          small
          caption={topDoc ? `${topDoc.count} request${topDoc.count === 1 ? '' : 's'} · all time` : undefined}
          hint={describeTopDocument(topDoc)}
        />
        <StatCard
          icon={<Calendar className="w-6 h-6 text-purple-600" />}
          bg="bg-purple-50"
          value={peakDay}
          label="Busiest Weekday"
          small
          caption={peakDateLabel ? `Peak day: ${peakDateLabel}` : 'By request volume · all time'}
          hint={peakHint}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-2 gap-5 no-print">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-bold text-gray-800 mb-4">Requests by Document Type</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={documentChartData} margin={{ top: 0, right: 0, left: -20, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-35} textAnchor="end" interval={0} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Requests" fill="#7B1113" radius={[4, 4, 0, 0]} />
              <Bar dataKey="released" name="Released" fill="#C9A84C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <StatusPieCard data={statusPieData} pct={statusPct} />
      </div>

      {/* Monthly Trend */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 no-print">
        <h3 className="font-bold text-gray-800 mb-4">Monthly Trend (Last 6 Months)</h3>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={monthlyTrend} margin={{ top: 0, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip />
            <Legend iconSize={10} />
            <Line type="monotone" dataKey="requests" name="Requests" stroke="#7B1113" strokeWidth={2} />
            <Line type="monotone" dataKey="released" name="Released" stroke="#C9A84C" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Visitor Stats */}
      <div className="grid grid-cols-3 gap-4 no-print">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <p className="text-sm text-gray-500 mb-1">Total Visitors Logged</p>
          <p className="text-3xl font-black text-gray-800">{visitorsTotal}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <p className="text-sm text-gray-500 mb-1">Visitors Today</p>
          <p className="text-3xl font-black text-gray-800">{visitorsToday}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <p className="text-sm text-gray-500 mb-1">Pending Requests Rate</p>
          <p className="text-3xl font-black text-amber-600">{pendingRate}%</p>
        </div>
      </div>

      {/* AI Report error */}
      {generateReport.isError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 text-red-700 text-sm no-print">
          Failed to generate report. Check that ANTHROPIC_API_KEY is set in the backend .env file.
        </div>
      )}

      {/* AI Report — printable */}
      {aiReport && (
        <AiReportCard
          report={aiReport}
          reportDate={reportDate}
          totalReq={totalReq}
          completionRate={completionRate}
          pendingCount={pendingCount}
          visitorsTotal={visitorsTotal}
        />
      )}
    </div>
  )
}