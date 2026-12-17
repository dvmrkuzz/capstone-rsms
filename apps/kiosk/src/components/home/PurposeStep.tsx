import { FileText, Package } from 'lucide-react'

export type Purpose = 'document-request' | 'pickup'

interface PurposeStepProps {
  firstName: string
  onSelect: (purpose: Purpose) => void
  onBack: () => void
}

// Second kiosk step: the visitor picks a document request or a pickup.
export default function PurposeStep({ firstName, onSelect, onBack }: Readonly<PurposeStepProps>) {
  return (
    <div className="w-full max-w-2xl space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-black text-white tracking-wide">
          HOW CAN WE HELP YOU?
        </h1>
        <p className="text-white/70 text-lg">
          Welcome, <span className="font-bold text-white">{firstName}</span>! Select your purpose
        </p>
      </div>

      <div className="grid grid-cols-2 gap-8">
        <button
          onClick={() => { onSelect('document-request') }}
          className="bg-white rounded-3xl p-10 text-center shadow-2xl transition-all active:scale-95 hover:scale-105"
        >
          <div className="w-24 h-24 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{ background: '#F5EDED' }}>
            <FileText className="w-12 h-12" style={{ color: '#7B1113' }} />
          </div>
          <p className="font-black text-2xl tracking-wide mb-2" style={{ color: '#7B1113' }}>DOCUMENT</p>
          <p className="font-black text-2xl tracking-wide mb-3" style={{ color: '#7B1113' }}>REQUEST</p>
          <p className="text-sm text-gray-500 leading-snug">
            Request TOR, COE, Diploma, Good Moral &amp; other documents
          </p>
        </button>

        <button
          onClick={() => { onSelect('pickup') }}
          className="rounded-3xl p-10 text-center shadow-2xl transition-all active:scale-95 hover:scale-105 border-2"
          style={{ background: 'rgba(255,255,255,0.12)', borderColor: 'rgba(240,208,128,0.6)' }}
        >
          <div className="w-24 h-24 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{ background: 'rgba(240,208,128,0.2)' }}>
            <Package className="w-12 h-12" style={{ color: '#F0D080' }} />
          </div>
          <p className="font-black text-2xl tracking-wide mb-2 text-white">PICK UP</p>
          <p className="font-black text-2xl tracking-wide mb-3 text-white">DOCUMENT</p>
          <p className="text-white/60 text-sm leading-snug">
            Claim a previously requested document
          </p>
        </button>
      </div>

      <div className="text-center">
        <button
          onClick={() => { onBack() }}
          className="text-white/50 hover:text-white text-sm underline transition"
        >
          ← Go back and edit details
        </button>
      </div>
    </div>
  )
}
