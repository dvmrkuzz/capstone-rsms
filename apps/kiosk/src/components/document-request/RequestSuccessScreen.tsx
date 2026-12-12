import { Printer } from 'lucide-react'
import type { SuccessData } from './types'

interface RequestSuccessScreenProps {
  firstName: string
  successData: SuccessData
}

export default function RequestSuccessScreen({ firstName, successData }: Readonly<RequestSuccessScreenProps>) {
  return (
  <div className="min-h-screen flex flex-col relative overflow-hidden print:hidden"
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
        <h2 className="text-4xl font-black text-white mb-1">Request Submitted!</h2>
        <p className="text-white/70 text-xl">Welcome, {firstName}!</p>
      </div>

      {/* Queue Number */}
      <div className="bg-white rounded-3xl px-16 py-6 shadow-2xl">
        <p className="text-xs font-semibold text-gray-400 mb-1 tracking-widest uppercase">Your Queue Number</p>
        <p className="text-8xl font-black tracking-tight" style={{ color: '#7B1113' }}>
          {successData.queueNumber}
        </p>
        <p className="text-gray-500 text-sm mt-1">Please wait for your number to be called</p>
      </div>

      {/* Tracking Code */}
      {successData.trackingNumber && (
        <div className="rounded-2xl px-8 py-4 border-2"
          style={{ background: 'rgba(240,208,128,0.15)', borderColor: 'rgba(240,208,128,0.5)' }}>
          <p className="text-white/60 text-sm mb-1">Tracking Code</p>
          <p className="font-black text-2xl tracking-widest font-mono" style={{ color: '#F0D080' }}>
            {successData.trackingNumber}
          </p>
          <p className="text-white/50 text-xs mt-1">Save this to track your request online</p>
        </div>
      )}

      {/* Print Button */}
      <button
        onClick={() => { window.print() }}
        className="flex items-center gap-3 px-8 py-4 bg-white rounded-2xl font-black text-lg shadow-lg transition active:scale-95 hover:bg-gray-50"
        style={{ color: '#7B1113' }}
      >
        <Printer className="w-6 h-6" />
        PRINT SLIP FOR CASHIER
      </button>

      <p className="text-white/40 text-sm">Returning to home screen in 15 seconds...</p>
    </div>

    <div className="h-1.5 w-full"
      style={{ background: 'linear-gradient(90deg, #C9A84C, #F0D080, #C9A84C)' }} />
  </div>
  )
}
