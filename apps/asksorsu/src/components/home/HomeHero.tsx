// Banner at the top of the portal home page.
export default function HomeHero() {
  return (
    <div className="rounded-2xl p-6 sm:p-10 text-white relative overflow-hidden mb-6"
      style={{ background: 'linear-gradient(135deg, #7B1113 0%, #A01515 100%)' }}>
      <div className="absolute inset-0 opacity-5 flex items-center justify-end pr-8 pointer-events-none">
        <div className="w-72 h-72 rounded-full border-4 border-white" />
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-0.5"
        style={{ background: 'linear-gradient(90deg, #C9A84C, #F0D080, #C9A84C)' }} />
      <p className="text-white/60 text-sm mb-1 relative z-10">Official Portal</p>
      <h1 className="text-2xl sm:text-3xl font-black tracking-wide relative z-10">
        Registrar&apos;s Office
      </h1>
      <p className="text-white/80 mt-1 relative z-10 text-sm sm:text-base">
        Sorsogon State University — Bulan Campus
      </p>
      <p className="text-white/60 text-sm mt-1 relative z-10">
        Announcements and request tracking in one place — tap the chat button anytime for the Registrar Assistant
      </p>
    </div>
  )
}
