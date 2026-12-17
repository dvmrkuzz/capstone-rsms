import { NavLink } from 'react-router-dom'
import { Megaphone, Search } from 'lucide-react'

const SERVICES = [
  '📄 Transcript of Records',
  '🎓 Certificate of Enrollment',
  '📋 Good Moral Certificate',
  '🏆 Certificate of Graduation',
  '📜 Diploma',
]

// Right-hand column: office info, tracking shortcut and the list of services.
export default function HomeSidebar() {
  return (
    <div className="w-full xl:w-72 shrink-0 space-y-4">

      {/* Office Info */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="h-14 w-full relative"
          style={{ background: 'linear-gradient(135deg, #7B1113, #A01515)' }}>
          <div className="absolute bottom-0 left-0 right-0 h-0.5"
            style={{ background: 'linear-gradient(90deg, #C9A84C, #F0D080, #C9A84C)' }} />
        </div>
        {/* Positioned so that the badge paints above the banner above it.
            A static block would be painted beneath the banner, which is
            relatively positioned, regardless of document order. */}
        <div className="px-5 pb-5 -mt-5 relative z-10">
          <div className="w-12 h-12 rounded-xl bg-white shadow-md flex items-center justify-center border-2 border-white">
            <Megaphone className="w-6 h-6" style={{ color: '#7B1113' }} />
          </div>
          <h3 className="font-bold text-gray-800 mt-2">Registrar&apos;s Office</h3>
          <p className="text-xs text-gray-500">SorSU Bulan Campus</p>
          <div className="mt-3 pt-3 border-t border-gray-100 space-y-2 text-xs text-gray-500">
            <p>📍 Bulan, Sorsogon</p>
            <p>🕐 Mon–Fri, 8:00 AM – 5:00 PM</p>
            <p>📋 Official Registrar Portal</p>
          </div>
        </div>
      </div>

      {/* Track Request */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
          Track Your Request
        </p>
        <p className="text-xs text-gray-400 mb-3">
          Enter your tracking code to check the status of your document request.
        </p>
        <NavLink to="/track"
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-white text-sm font-semibold transition hover:opacity-90"
          style={{ background: '#7B1113' }}>
          <Search className="w-4 h-4" />
          Enter Tracking Code
        </NavLink>
      </div>

      {/* Services */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
          Available Services
        </p>
        <ul className="text-sm text-gray-600 space-y-2">
          {SERVICES.map(s => (
            <li key={s} className="flex items-center gap-2 py-1.5 border-b border-gray-50 last:border-0">
              {s}
            </li>
          ))}
        </ul>
      </div>

    </div>
  )
}
