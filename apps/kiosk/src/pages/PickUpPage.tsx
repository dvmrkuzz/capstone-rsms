import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import api from '../lib/api'
import KioskStepHeader from '../components/KioskStepHeader'

interface SuccessData {
  queueNumber: string
  trackingNumber: string | null
  visitorName: string
}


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

interface PickUpSuccessProps {
  firstName: string
  queueNumber: string
  trackingCode: string
}

function PickUpSuccess({ firstName, queueNumber, trackingCode }: Readonly<PickUpSuccessProps>) {
  return (
    <>
      {/* No printed slip is issued on the pick-up path. The visitor already
          holds the slip produced when the document was originally requested,
          which the registrar uses to verify the document and compute the fee.
          Only the queue number and the tracking code are shown on screen. */}

      {/* Screen Success */}
      <div className="min-h-screen flex flex-col relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #7B1113 0%, #A01515 40%, #7B1113 100%)' }}>
        <div className="h-1.5 w-full"
          style={{ background: 'linear-gradient(90deg, #C9A84C, #F0D080, #C9A84C)' }} />

        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center space-y-6">
          <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-2xl">
            <svg className="w-14 h-14" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="11" stroke="#7B1113" strokeWidth="2" />
              <path d="M6 12l4 4 8-8" stroke="#7B1113" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          <div>
            <h2 className="text-4xl font-black text-white mb-1">Logged In!</h2>
            <p className="text-white/70 text-xl">Welcome, {firstName}!</p>
          </div>

          <div className="bg-white rounded-3xl px-16 py-6 shadow-2xl">
            <p className="text-xs font-semibold text-gray-400 mb-1 tracking-widest uppercase">Your Queue Number</p>
            <p className="text-8xl font-black tracking-tight" style={{ color: '#7B1113' }}>
              {queueNumber}
            </p>
            <p className="text-gray-500 text-sm mt-1">Please wait for your number to be called at the window</p>
          </div>

          {trackingCode !== '' && (
            <div
              className="rounded-2xl px-10 py-4 border-2"
              style={{ background: 'rgba(255,255,255,0.12)', borderColor: 'rgba(240,208,128,0.6)' }}
            >
              <p className="text-white/60 text-sm mb-1">Tracking Code</p>
              <p className="text-2xl font-black tracking-widest" style={{ color: '#F0D080' }}>
                {trackingCode.toUpperCase()}
              </p>
            </div>
          )}

          <p className="text-white/70 text-base max-w-md">
            Please present the slip from your original document request at the
            Registrar window when your queue number is called.
          </p>

          <p className="text-white/40 text-sm">Returning to home screen in 15 seconds...</p>
        </div>

        <div className="h-1.5 w-full"
          style={{ background: 'linear-gradient(90deg, #C9A84C, #F0D080, #C9A84C)' }} />
      </div>
    </>
  )
}

function SubmitLabel({ submitting }: Readonly<{ submitting: boolean }>) {
  if (!submitting) return <>GET QUEUE NUMBER</>
  return (
    <span className="flex items-center justify-center gap-3">
      <Loader2 className="w-6 h-6 animate-spin" /> Processing...
    </span>
  )
}

export default function PickUpPage() {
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

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successData, setSuccessData] = useState<SuccessData | null>(null)
  const [trackingCode, setTrackingCode] = useState('')

  const handleSubmit = async () => {
    if (!fullName) return
    setSubmitting(true)
    setError('')
    try {
      const res = await api.post('/visitors/checkin', {
        visitorName: fullName,
        studentId: idNumber || undefined,
        contactNumber: contactNumber || undefined,
        purpose: 'pick_up',
        visitorType,
        trackingNumber: trackingCode.trim() || undefined,
      })
      setSuccessData(res.data)
      setTimeout(() => { navigate('/'); }, 15000)
    } catch {
      setError('Submission failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (successData) {
    return (
      <PickUpSuccess
        firstName={firstName}
        queueNumber={successData.queueNumber}
        trackingCode={trackingCode.trim()}
      />
    )
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#F5F5F5' }}>
      <KioskStepHeader
        title="Pick Up Document"
        subtitle="Get a queue number to claim your document"
      />

      <div className="flex-1 flex items-start justify-center px-8 py-10 overflow-y-auto">
        <div className="w-full max-w-lg space-y-6">

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-5 py-4 text-base">
              {error}
            </div>
          )}

          {/* Requestor summary */}
          <div className="bg-white rounded-2xl px-5 py-4 border border-gray-100 shadow-sm">
            <p className="text-xs text-gray-400 mb-1">Picking up as</p>
            <p className="font-bold text-gray-800 text-lg">{fullName}</p>
            <p className="text-sm text-gray-500">{contactNumber}{idNumber ? ` · ID: ${idNumber}` : ''}</p>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
            <div>
              <label htmlFor="pickup-tracking-code" className="block text-base font-bold mb-2" style={{ color: '#7B1113' }}>
                Tracking Code <span className="text-gray-400 font-normal text-sm">(optional)</span>
              </label>
              <input id="pickup-tracking-code"
                value={trackingCode}
                onChange={e => { setTrackingCode(e.target.value.toUpperCase()) }}
                className="w-full px-5 py-4 border-2 border-gray-200 rounded-xl text-base font-mono focus:outline-none focus:border-red-800 transition"
                placeholder="RSMS-YYYYMMDD-XXXX"
              />
              <p className="text-xs text-gray-400 mt-1.5">
                From your original document request slip — helps staff find your document faster
              </p>
            </div>
          </div>

          <button
            onClick={() => { void handleSubmit() }}
            disabled={!fullName || submitting}
            className="w-full py-5 text-white rounded-2xl text-xl font-black tracking-wide disabled:opacity-50 transition active:scale-95"
            style={{ background: 'linear-gradient(135deg, #7B1113, #A01515)' }}
          >
            <SubmitLabel submitting={submitting} />
          </button>
        </div>
      </div>
    </div>
  )
}