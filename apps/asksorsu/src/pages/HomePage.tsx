import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import type { Announcement } from '../types'
import HomeHero from '../components/home/HomeHero'
import QuickLinks from '../components/home/QuickLinks'
import AnnouncementFeed from '../components/home/AnnouncementFeed'
import HomeSidebar from '../components/home/HomeSidebar'

export default function HomePage() {
  const { data: announcements, isLoading } = useQuery({
    queryKey: ['public-announcements'],
    queryFn: () => api.get<Announcement[]>('/announcements/active').then(r => r.data),
    // Announcements are published from the dashboard while this page may
    // already be open on a visitor's device, so the list is refreshed on an
    // interval as well as when the window regains focus.
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    staleTime: 30_000,
  })

  return (
    <div className="w-full px-4 sm:px-6 lg:px-10 py-6">
      <HomeHero />
      <QuickLinks />

      {/* Main layout: Feed + Sidebar */}
      <div className="flex flex-col xl:flex-row gap-6">
        <AnnouncementFeed announcements={announcements} isLoading={isLoading} />
        <HomeSidebar />
      </div>
    </div>
  )
}
