import { NavLink } from 'react-router-dom'
import { Megaphone, Search, ArrowRight } from 'lucide-react'

const quickLinks = [
  { to: '/track', icon: Search, label: 'Track Request', desc: 'Check document request status', color: '#7B1113', bg: '#F9F0F0' },
  { to: '/announcements', icon: Megaphone, label: 'All Announcements', desc: 'View all office posts', color: '#1A6B3A', bg: '#EFF8F3' },
]

// Shortcut cards under the banner.
export default function QuickLinks() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
      {quickLinks.map(({ to, icon: Icon, label, desc, color, bg }) => (
        <NavLink key={to} to={to}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-all group flex items-center gap-4 sm:flex-col sm:items-start">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: bg }}>
            <Icon className="w-6 h-6" style={{ color }} />
          </div>
          <div className="flex-1 sm:flex-none">
            <p className="font-bold text-gray-800 text-sm">{label}</p>
            <p className="text-xs text-gray-500 mt-0.5">{desc}</p>
          </div>
          <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500 transition ml-auto sm:hidden" />
        </NavLink>
      ))}
    </div>
  )
}
