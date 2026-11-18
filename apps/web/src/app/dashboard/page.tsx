import RequireAuth from "@/components/auth/RequireAuth"
import MediaGraphDashboard from "@/components/dashboard/MediaGraphDashboard"

export default function DashboardPage() {
  return (
    <RequireAuth requireOnboarding>
      <MediaGraphDashboard />
    </RequireAuth>
  )
}
