/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { FileText, Loader2 } from 'lucide-react'
import type { Dispatch, SetStateAction } from 'react'
import { DOC_ICONS } from './types'
import type { Assessment, DocType } from './types'

// Selected / unselected look shared by the lane and purpose buttons.
function choiceStyle(selected: boolean) {
  return selected
    ? { background: '#7B1113', color: 'white', borderColor: '#7B1113' }
    : { background: '#F9F0F0', color: '#7B1113', borderColor: 'transparent' }
}

interface SelectedDocSummaryProps {
  selectedDoc: DocType | null
  assessment: Assessment | null
}

export function SelectedDocSummary({ selectedDoc, assessment }: Readonly<SelectedDocSummaryProps>) {
  const SelectedIcon = selectedDoc ? DOC_ICONS[selectedDoc.name] ?? FileText : FileText
  return (
    <div className="bg-white rounded-2xl px-5 py-3 mb-6 border border-gray-100 flex items-center gap-3">
      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: '#F5EDED' }}>
        <SelectedIcon className="w-5 h-5" style={{ color: '#7B1113' }} />
      </div>
      <div>
        <p className="text-xs text-gray-400">Selected document</p>
        <p className="font-bold text-gray-800">{selectedDoc?.name}</p>
      </div>
      {assessment && assessment.total > 0 && (
        <div className="ml-auto text-right">
          <p className="text-xs text-gray-400">
            {assessment.indicative ? 'Fees so far' : 'Total fees'}
          </p>
          <p className="font-bold" style={{ color: '#7B1113' }}>
            ₱{assessment.total.toFixed(2)}{assessment.indicative ? '+' : ''}
          </p>
        </div>
      )}
    </div>
  )
}

interface PagesFieldProps {
  pages: number
  setPages: Dispatch<SetStateAction<number>>
}

// Page count, for documents charged per page.
export function PagesField({ pages, setPages }: Readonly<PagesFieldProps>) {
  return (
      <div>
        <p className="block text-base font-bold mb-2" style={{ color: '#7B1113' }}>
          Number of Pages *
        </p>
        <div className="flex items-center gap-4">
          <button
            onClick={() => { setPages(p => Math.max(1, p - 1)) }}
            className="w-14 h-14 rounded-xl text-2xl font-black border-2 border-gray-200 hover:border-red-800 transition"
            style={{ color: '#7B1113' }}
          >−</button>
          <span className="text-4xl font-black text-gray-800 w-16 text-center">{pages}</span>
          <button
            onClick={() => { setPages(p => Math.min(100, p + 1)) }}
            className="w-14 h-14 rounded-xl text-2xl font-black border-2 border-gray-200 hover:border-red-800 transition"
            style={{ color: '#7B1113' }}
          >+</button>
        </div>
        <p className="text-xs text-gray-400 mt-1.5">
          This document is charged per page. If you are unsure, leave it at 1 — the
          Registrar's Office will confirm the page count and the final amount.
        </p>
      </div>
  )
}

function regularDays(days: number) {
  if (!days) return ''
  return ` · about ${days} working day${days === 1 ? '' : 's'}`
}

interface LaneSelectorProps {
  selectedDoc: DocType
  isExpress: boolean
  onChange: (isExpress: boolean) => void
}

// Express lane choice, shown only when the document has an express fee.
export function LaneSelector({ selectedDoc, isExpress, onChange }: Readonly<LaneSelectorProps>) {
  const perPage = selectedDoc.pagesBased ? ' per page' : ''
  return (
      <div>
        <p className="block text-base font-bold mb-2" style={{ color: '#7B1113' }}>
          Processing Lane
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => { onChange(false) }}
            className="px-3 py-3 rounded-xl text-sm font-medium text-left transition border-2"
            style={choiceStyle(!isExpress)}
          >
            <span className="block font-bold">Regular</span>
            <span className="block text-xs opacity-80">
              ₱{Number(selectedDoc.fee).toFixed(2)}{perPage}
            {regularDays(selectedDoc.processingDays)}
            </span>
          </button>
          <button
            onClick={() => { onChange(true) }}
            className="px-3 py-3 rounded-xl text-sm font-medium text-left transition border-2"
            style={choiceStyle(isExpress)}
          >
            <span className="block font-bold">Express Lane</span>
            <span className="block text-xs opacity-80">
              ₱{Number(selectedDoc.expressFee).toFixed(2)}{perPage} · rush processing
            </span>
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-1.5">
          Express Lane means your document is processed ahead of regular requests for a
          higher fee. Choose Regular if you are not in a hurry.
        </p>
      </div>
  )
}

// Assessment of fees. Not a receipt: the system takes no payment.
export function FeeStatement({ assessment }: Readonly<{ assessment: Assessment }>) {
  return (
        <div className="rounded-xl border-2 p-4" style={{ borderColor: '#C9A84C', background: '#FFFDF7' }}>
          <p className="font-bold text-sm mb-2" style={{ color: '#7B1113' }}>
            Statement of Fees
          </p>
          {assessment.lines.map(line => (
            <div key={line.label} className="flex justify-between gap-3 text-sm py-1">
              <span className="text-gray-600">
                {line.label}
                <span className="block text-xs text-gray-400">{line.detail}</span>
              </span>
              <span className="font-bold text-gray-800 whitespace-nowrap">
                ₱{line.amount.toFixed(2)}
              </span>
            </div>
          ))}
          <div className="flex justify-between border-t mt-2 pt-2 font-black" style={{ color: '#7B1113' }}>
            <span>{assessment.indicative ? 'Amount so far' : 'Total amount payable'}</span>
            <span>₱{assessment.total.toFixed(2)}</span>
          </div>
          {assessment.note && (
            <p className="text-xs text-gray-500 mt-2">{assessment.note}</p>
          )}
          <p className="text-xs text-gray-400 mt-2">
            Payable at the Cashier's Office. This is an assessment of fees, not an
            official receipt.
          </p>
        </div>
  )
}

const PURPOSES = [
  'Employment Application',
  'Graduate School Application',
  'Scholarship Application',
  'Transfer of School',
  'Board Exam Application',
  'Personal Copy',
]

interface PurposePickerProps {
  value: string
  onChange: (purpose: string) => void
}

export function PurposePicker({ value, onChange }: Readonly<PurposePickerProps>) {
  return (
        <div>
          <p className="block text-base font-bold mb-2" style={{ color: '#7B1113' }}>
            Purpose / Reason *
          </p>
          <div className="grid grid-cols-2 gap-2 mb-3">
            {PURPOSES.map(p => (
              <button key={p}
                onClick={() => { onChange(p) }}
                className="px-3 py-2.5 rounded-xl text-sm font-medium text-left transition border-2"
                style={choiceStyle(value === p)}
              >
                {p}
              </button>
            ))}
          </div>
          <input
            value={value}
            onChange={e => { onChange(e.target.value) }}
            className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl text-sm focus:outline-none focus:border-red-800 transition"
            placeholder="Or type your purpose here..."
          />
        </div>
  )
}

interface RequestorSummaryProps {
  fullName: string
  contactNumber: string
  idNumber: string
}

export function RequestorSummary({ fullName, contactNumber, idNumber }: Readonly<RequestorSummaryProps>) {
  return (
    <div className="bg-white rounded-2xl px-5 py-3 mb-6 border border-gray-100">
      <p className="text-xs text-gray-400 mb-1">Requesting as</p>
      <p className="font-bold text-gray-800">{fullName}</p>
      <p className="text-sm text-gray-500">{contactNumber}{idNumber ? ` · ID: ${idNumber}` : ''}</p>
    </div>
  )
}

interface EmailFieldProps {
  value: string
  onChange: (email: string) => void
}

export function EmailField({ value, onChange }: Readonly<EmailFieldProps>) {
  return (
    <div>
      <label htmlFor="documentrequest-email-address" className="block text-base font-bold mb-2" style={{ color: '#7B1113' }}>
        Email Address *
      </label>
      <input id="documentrequest-email-address"
        type="email"
        value={value}
        onChange={e => { onChange(e.target.value) }}
        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl text-base focus:outline-none focus:border-red-800 transition"
        placeholder="your.email@gmail.com"
      />
      <p className="text-xs text-gray-400 mt-1.5">
        Use your Google email so you can track this request when you log in to the portal.
      </p>
    </div>
  )
}

interface CopiesFieldProps {
  copies: number
  onChange: (update: (copies: number) => number) => void
}

export function CopiesField({ copies, onChange }: Readonly<CopiesFieldProps>) {
  return (
    <div>
      <p className="block text-base font-bold mb-2"style={{ color: '#7B1113' }}>
        Number of Copies *
      </p>
      <div className="flex items-center gap-4">
        <button
          onClick={() => { onChange(c => Math.max(1, c - 1)) }}
          className="w-14 h-14 rounded-xl text-2xl font-black border-2 border-gray-200 hover:border-red-800 transition"
          style={{ color: '#7B1113' }}
        >−</button>
        <span className="text-4xl font-black text-gray-800 w-16 text-center">
          {copies}
        </span>
        <button
          onClick={() => { onChange(c => Math.min(10, c + 1)) }}
          className="w-14 h-14 rounded-xl text-2xl font-black border-2 border-gray-200 hover:border-red-800 transition"
          style={{ color: '#7B1113' }}
        >+</button>
      </div>
    </div>
  )
}

export function SubmitLabel({ submitting }: Readonly<{ submitting: boolean }>) {
  if (!submitting) return <>SUBMIT REQUEST</>
  return (
    <span className="flex items-center justify-center gap-3">
      <Loader2 className="w-6 h-6 animate-spin" /> Processing...
    </span>
  )
}

interface FeeFieldsProps {
  selectedDoc: DocType | null
  pages: number
  setPages: Dispatch<SetStateAction<number>>
  isExpress: boolean
  setIsExpress: (isExpress: boolean) => void
  assessment: Assessment | null
}

// Page count, processing lane and the running statement of fees.
export function FeeFields({ selectedDoc, pages, setPages, isExpress, setIsExpress, assessment }: Readonly<FeeFieldsProps>) {
  return (
    <>
      {selectedDoc?.pagesBased && <PagesField pages={pages} setPages={setPages} />}

      {selectedDoc?.expressFee != null && (
        <LaneSelector selectedDoc={selectedDoc} isExpress={isExpress} onChange={setIsExpress} />
      )}

      {assessment && assessment.lines.length > 0 && <FeeStatement assessment={assessment} />}
    </>
  )
}
