'use client'
import MasterAgentDashboard from '@/components/master-agent/MasterAgentDashboard'

/**
 * Home = the Master Agent Dashboard (Control Plane identity). The previous
 * monitoring widgets (summaries / quick actions) now live behind the rail's
 * section pages; this route is intentionally the single-core immersive view.
 */
export default function DashboardPage() {
  return <MasterAgentDashboard />
}
