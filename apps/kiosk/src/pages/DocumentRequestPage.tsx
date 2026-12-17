import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import api from '../lib/api'
import KioskStepHeader from '../components/KioskStepHeader'
import DocTypeGrid from '../components/document-request/DocTypeGrid'
import RequestSlip from '../components/document-request/RequestSlip'
import RequestSuccessScreen from '../components/document-request/RequestSuccessScreen'
import {
  SelectedDocSummary, RequestorSummary, EmailField, CopiesField, FeeFields,
  PurposePicker, SubmitLabel,
} from '../components/document-request/RequestDetailsFields'
import { useDocTypes, useFeeAssessment } from '../components/document-request/hooks'
import type { DocType, SuccessData } from '../components/document-request/types'

type Step = 'doc-type' | 'request-details' | 'success'

interface VisitorState {
  firstName: string
  lastName: string
  contactNumber: string
  idNumber: string
  visitorType: string
}

// Router state may be missing (refresh, bookmark, direct URL); fall back to blanks.
function visitorFields(visitor: VisitorState | null) {
  return {
    firstName: visitor?.firstName ?? '',
    lastName: visitor?.lastName ?? '',
    contactNumber: visitor?.contactNumber ?? '',
    idNumber: visitor?.idNumber ?? '',
    visitorType: visitor?.visitorType ?? 'non_student',
  }
}

interface RequestDetails {
  copies: number
  purpose: string
  email: string
}

function isComplete(fullName: string, selectedDoc: DocType | null, details: RequestDetails): selectedDoc is DocType {
  return Boolean(fullName && selectedDoc && details.purpose.trim() && details.email.trim())
}

interface CheckinInput {
  fullName: string
  idNumber: string
  contactNumber: string
  visitorType: string
  selectedDoc: DocType
  details: RequestDetails
  pages: number
  isExpress: boolean
}

function checkinPayload({
  fullName, idNumber, contactNumber, visitorType, selectedDoc, details, pages, isExpress,
}: CheckinInput) {
  return {
    visitorName: fullName,
    email: details.email.trim(),
    studentId: idNumber || undefined,
    contactNumber: contactNumber || undefined,
    purpose: 'document_request',
    visitorType,
    documentTypeId: selectedDoc.id,
    copies: details.copies,
    pages: selectedDoc.pagesBased ? pages : undefined,
    isExpress,
    requestPurpose: details.purpose.trim(),
  }
}

const STEP_SUBTITLES: Record<Exclude<Step, 'success'>, string> = {
  'doc-type': 'Step 1 of 2 — Select document type',
  'request-details': 'Step 2 of 2 — Request details',
}

export default function DocumentRequestPage() {
  const navigate = useNavigate()

  const { state } = useLocation()
  const visitor = state as VisitorState | null

  // The kiosk is a shared device. If this page is reached without visitor
  // details in router state -- by a refresh, a bookmark, or a direct URL --
  // return to the welcome screen rather than submitting an incomplete record.
  useEffect(() => {
    if (!visitor?.firstName) navigate('/', { replace: true })
  }, [visitor, navigate])

  const { firstName, lastName, contactNumber, idNumber, visitorType } = visitorFields(visitor)
  const fullName = `${firstName} ${lastName}`.trim()

  const [step, setStep] = useState<Step>('doc-type')
  const [selectedDoc, setSelectedDoc] = useState<DocType | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successData, setSuccessData] = useState<SuccessData | null>(null)
  const [pages, setPages] = useState(1)
  const [isExpress, setIsExpress] = useState(false)
  const [requestDetails, setRequestDetails] = useState<RequestDetails>({
    copies: 1,
    purpose: '',
    email: '',
  })

  const { docTypes, loading: loadingDocTypes } = useDocTypes(setError)

  const handleSelectDoc = (doc: DocType) => {
    setSelectedDoc(doc)
    setStep('request-details')
  }

  const assessment = useFeeAssessment(selectedDoc, requestDetails.copies, pages, isExpress)

  const handleSubmit = async () => {
    if (!isComplete(fullName, selectedDoc, requestDetails)) return
    setSubmitting(true)
    setError('')
    try {
      const res = await api.post('/visitors/checkin', checkinPayload({
        fullName, idNumber, contactNumber, visitorType,
        selectedDoc, details: requestDetails, pages, isExpress,
      }))
      setSuccessData(res.data)
      setStep('success')
      setTimeout(() => { navigate('/'); }, 15000)
    } catch {
      setError('Submission failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (step === 'success' && successData) {
    return (
      <>
        <RequestSlip
          successData={successData}
          fullName={fullName}
          contactNumber={contactNumber}
          idNumber={idNumber}
          selectedDoc={selectedDoc}
          copies={requestDetails.copies}
          pages={pages}
          isExpress={isExpress}
          purpose={requestDetails.purpose}
          assessment={assessment}
        />
        <RequestSuccessScreen firstName={firstName} successData={successData} />
      </>
    )
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#F5F5F5' }}>
      <KioskStepHeader
        title="Document Request"
        subtitle={STEP_SUBTITLES[step === 'doc-type' ? 'doc-type' : 'request-details']}
        onBack={() => {
          if (step === 'request-details') setStep('doc-type')
          else navigate('/')
        }}
        steps={{ total: 2, current: step === 'doc-type' ? 1 : 2 }}
      />

      <div className="flex-1 overflow-y-auto px-8 py-8">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-5 py-4 text-base mb-6">
            {error}
          </div>
        )}

        {/* Step 1: Document Type */}
        {step === 'doc-type' && (
          <div>
            <h2 className="text-2xl font-black text-gray-800 mb-1">What document do you need?</h2>
            <p className="text-gray-500 mb-6 text-base">Tap to select the document type</p>

            <DocTypeGrid loading={loadingDocTypes} docTypes={docTypes} onSelect={handleSelectDoc} />
          </div>
        )}

        {/* Step 2: Request Details */}
        {step === 'request-details' && (
          <div className="max-w-lg mx-auto">
            <SelectedDocSummary selectedDoc={selectedDoc} assessment={assessment} />

            <RequestorSummary fullName={fullName} contactNumber={contactNumber} idNumber={idNumber} />

            <div className="bg-white rounded-2xl shadow-sm borderborder-gray-100 p-6 space-y-5">
              <EmailField
                value={requestDetails.email}
                onChange={email => { setRequestDetails(d => ({ ...d, email })) }}
              />

              <CopiesField
                copies={requestDetails.copies}
                onChange={update => { setRequestDetails(d => ({ ...d, copies: update(d.copies) })) }}
              />

              <FeeFields
                selectedDoc={selectedDoc}
                pages={pages}
                setPages={setPages}
                isExpress={isExpress}
                setIsExpress={setIsExpress}
                assessment={assessment}
              />

              <PurposePicker
                value={requestDetails.purpose}
                onChange={purpose => { setRequestDetails(d => ({ ...d, purpose })) }}
              />
            </div>

            <button
              onClick={() => { void handleSubmit() }}
              disabled={!requestDetails.purpose.trim() || submitting}
              className="w-full mt-6 py-5 text-white rounded-2xl text-xl font-black tracking-wide disabled:opacity-50 transition active:scale-95"
              style={{ background: 'linear-gradient(135deg, #7B1113, #A01515)' }}
            >
              <SubmitLabel submitting={submitting} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}