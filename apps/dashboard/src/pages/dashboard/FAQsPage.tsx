/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, HelpCircle, ChevronDown, ChevronUp } from 'lucide-react'
import api from '../../lib/api'
import PageHeader from '../../components/ui/PageHeader'
import EmptyState from '../../components/ui/EmptyState'
import { useAuthStore } from '../../store/auth.store'

interface FAQ {
  id: string
  question: string
  answer: string
  category: string | null
  sortOrder: number
  isActive: boolean
  createdAt: string
}

interface FaqForm { question: string; answer: string; category: string; sortOrder: number }

const EMPTY_FORM: FaqForm = { question: '', answer: '', category: '', sortOrder: 0 }

interface FaqStats { total?: number; active?: number; inactive?: number; categories?: number }

function FaqStatsGrid({ stats }: Readonly<{ stats: FaqStats | undefined }>) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {[
        { label: 'Total FAQs', value: stats?.total ?? 0 },
        { label: 'Active', value: stats?.active ?? 0 },
        { label: 'Inactive', value: stats?.inactive ?? 0 },
        { label: 'Categories', value: stats?.categories ?? 0 },
      ].map(({ label, value }) => (
        <div key={label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-2xl font-black text-gray-800">{value}</p>
          <p className="text-xs text-gray-500 mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  )
}

interface FaqRowProps {
  faq: FAQ
  expanded: boolean
  canDelete: boolean
  onToggleExpand: (id: string) => void
  onToggleActive: (faq: FAQ) => void
  onEdit: (faq: FAQ) => void
  onDelete: (id: string) => void
}

function FaqRow({ faq, expanded, canDelete, onToggleExpand, onToggleActive, onEdit, onDelete }: Readonly<FaqRowProps>) {
  return (
      <div
        className={`bg-white rounded-xl border shadow-sm overflow-hidden ${
          !faq.isActive ? 'opacity-60 border-gray-100' : 'border-gray-100'
        }`}>
        <div className="px-5 py-4 flex items-start justify-between gap-4">
          <button
            onClick={() => { onToggleExpand(faq.id) }}
            className="flex-1 text-left"
          >
            <div className="flex items-center gap-2 mb-1">
              {faq.category && (
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-50"
                  style={{ color: '#7B1113' }}>
                  {faq.category}
                </span>
              )}
              {!faq.isActive && (
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">
                  Inactive
                </span>
              )}
            </div>
            <p className="font-semibold text-gray-800 text-sm">{faq.question}</p>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => { onToggleActive(faq) }}
              className={`text-xs font-medium px-2.5 py-1 rounded-full transition ${
                faq.isActive
                  ? 'bg-green-100 text-green-700 hover:bg-green-200'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              }`}
            >
              {faq.isActive ? 'Active' : 'Inactive'}
            </button>
            <button onClick={() => { onEdit(faq) }}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600">
              <Pencil className="w-4 h-4" />
            </button>
            {canDelete && (
              <button onClick={() => { onDelete(faq.id) }}
                className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button onClick={() => { onToggleExpand(faq.id) }}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
              {expanded
                ? <ChevronUp className="w-4 h-4" />
                : <ChevronDown className="w-4 h-4" />
              }
            </button>
          </div>
        </div>

        {expanded && (
          <div className="px-5 pb-4 border-t border-gray-50">
            <div className="h-0.5 w-8 rounded mt-3 mb-2" style={{ background: '#7B1113' }} />
            <p className="text-sm text-gray-600 leading-relaxed">{faq.answer}</p>
          </div>
        )}
      </div>
  )
}

function saveLabel(saving: boolean, editing: boolean) {
  if (saving) return 'Saving...'
  return editing ? 'Update FAQ' : 'Add FAQ'
}

interface FaqFormModalProps {
  form: FaqForm
  editing: boolean
  categories: string[]
  saving: boolean
  onChange: (form: FaqForm) => void
  onCancel: () => void
  onSubmit: () => void
}

function FaqFormModal({ form, editing, categories, saving, onChange, onCancel, onSubmit }: Readonly<FaqFormModalProps>) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-screen overflow-y-auto">
        <div className="h-1 w-10 rounded mb-4" style={{ background: '#7B1113' }} />
        <h3 className="font-bold text-gray-800 mb-5">
          {editing ? 'Edit FAQ' : 'Add New FAQ'}
        </h3>
        <div className="space-y-4">
          <div>
            <label htmlFor="faqs-question" className="block text-sm font-semibold mb-1.5" style={{ color: '#7B1113' }}>
              Question *
            </label>
            <textarea id="faqs-question"
              value={form.question}
              onChange={e => { onChange({ ...form, question: e.target.value }) }}
              rows={2}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-800 resize-none"
              placeholder="Enter the question..."
            />
          </div>
          <div>
            <label htmlFor="faqs-answer" className="block text-sm font-semibold mb-1.5" style={{ color: '#7B1113' }}>
              Answer *
            </label>
            <textarea id="faqs-answer"
              value={form.answer}
              onChange={e => { onChange({ ...form, answer: e.target.value }) }}
              rows={5}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-800 resize-none"
              placeholder="Enter the answer..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="faqs-category" className="block text-sm font-semibold mb-1.5" style={{ color: '#7B1113' }}>
                Category
              </label>
              <input id="faqs-category"
                value={form.category}
                onChange={e => { onChange({ ...form, category: e.target.value }) }}
                list="categories"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-800"
                placeholder="e.g. Documents"
              />
              <datalist id="categories">
                {categories.map((c: string) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="faqs-sort-order" className="block text-sm font-semibold mb-1.5" style={{ color: '#7B1113' }}>
                Sort Order
              </label>
              <input id="faqs-sort-order"
                type="number"
                value={form.sortOrder}
                onChange={e => { onChange({ ...form, sortOrder: Number.parseInt(e.target.value) || 0 }) }}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-800"
                placeholder="0"
              />
            </div>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onCancel}
            className="flex-1 px-4 py-2.5 border border-gray-200 rounded-lg text-sm hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={onSubmit}
            disabled={!form.question || !form.answer || saving}
            className="flex-1 px-4 py-2.5 text-white rounded-lg text-sm disabled:opacity-50"
            style={{ background: '#7B1113' }}
          >
            {saveLabel(saving, editing)}
          </button>
        </div>
      </div>
    </div>
  )
}

interface FaqListProps extends Omit<FaqRowProps, 'faq' | 'expanded'> {
  faqs: FAQ[] | undefined
  isLoading: boolean
  expandedId: string | null
}

function FaqList({ faqs, isLoading, expandedId, ...rowProps }: Readonly<FaqListProps>) {
  if (isLoading) {
    return <div className="text-center py-10 text-gray-400">Loading...</div>
  }
  if (!faqs?.length) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <EmptyState icon={HelpCircle} title="No FAQs yet" hint="Add your first one so students can find answers themselves." />
      </div>
    )
  }
  return (
    <>
      {faqs.map((faq: FAQ) => (
        <FaqRow key={faq.id} faq={faq} expanded={expandedId === faq.id} {...rowProps} />
      ))}
    </>
  )
}

export default function FAQsPage() {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const [showForm, setShowForm] = useState(false)
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<FaqForm>(EMPTY_FORM)

  const { data: faqs, isLoading } = useQuery({
    queryKey: ['faqs-admin', search],
    queryFn: () => api.get('/faqs/admin/all', {
      params: { ...(search && { search }) }
    }).then(r => r.data),
  })

  const { data: stats } = useQuery({
    queryKey: ['faqs-stats'],
    queryFn: () => api.get('/faqs/admin/stats').then(r => r.data),
  })

  const { data: categories } = useQuery({
    queryKey: ['faq-categories'],
    queryFn: () => api.get('/faqs/categories').then(r => r.data),
  })

  const create = useMutation({
    mutationFn: (data: FaqForm) => api.post('/faqs', data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['faqs-admin'] })
      void queryClient.invalidateQueries({ queryKey: ['faqs-stats'] })
      void queryClient.invalidateQueries({ queryKey: ['faq-categories'] })
      resetForm()
    },
  })

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: FaqForm }) =>
      api.patch(`/faqs/${id}`, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['faqs-admin'] })
      resetForm()
    },
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/faqs/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['faqs-admin'] })
      void queryClient.invalidateQueries({ queryKey: ['faqs-stats'] })
    },
  })

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/faqs/${id}`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['faqs-admin'] }),
  })

  const resetForm = () => {
    setShowForm(false)
    setEditingFaq(null)
    setForm(EMPTY_FORM)
  }

  const handleEdit = (faq: FAQ) => {
    setEditingFaq(faq)
    setForm({
      question: faq.question,
      answer: faq.answer,
      category: faq.category ?? '',
      sortOrder: faq.sortOrder,
    })
    setShowForm(true)
  }

  const handleSubmit = () => {
    if (!form.question || !form.answer) return
    if (editingFaq) {
      update.mutate({ id: editingFaq.id, data: form })
    } else {
      create.mutate(form)
    }
  }

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this FAQ? This cannot be undone.')) {
      remove.mutate(id)
    }
  }


  const toggleExpand = (id: string) => {
    setExpandedId(current => (current === id ? null : id))
  }

  return (
    <div className="space-y-5">

      <PageHeader
        icon={HelpCircle}
        title="FAQ Management"
        subtitle="Manage frequently asked questions for students"
        action={
          <button
            onClick={() => { resetForm(); setShowForm(true) }}
            className="flex items-center gap-2 px-4 py-2.5 bg-white rounded-lg text-sm font-semibold hover:bg-red-50 transition"
            style={{ color: '#7B1113' }}
          >
            <Plus className="w-4 h-4" />
            Add FAQ
          </button>
        }
      />

      <FaqStatsGrid stats={stats} />

      {/* Search */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <input
          value={search}
          onChange={e => { setSearch(e.target.value) }}
          placeholder="Search FAQs..."
          className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-800"
        />
      </div>

      {/* FAQ List */}
      <div className="space-y-3">
        <FaqList
          faqs={faqs}
          isLoading={isLoading}
          expandedId={expandedId}
          canDelete={user?.role === 'admin'}
          onToggleExpand={toggleExpand}
          onToggleActive={faq => { toggleActive.mutate({ id: faq.id, isActive: !faq.isActive }) }}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      </div>

      {showForm && (
        <FaqFormModal
          form={form}
          editing={editingFaq !== null}
          categories={categories ?? []}
          saving={create.isPending || update.isPending}
          onChange={setForm}
          onCancel={resetForm}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  )
}
