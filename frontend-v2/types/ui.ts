import { DASHBOARD_NAV_LINKS } from "@/constants/ui/dashboard-ui-constants"

export type DashboardNavLink = (typeof DASHBOARD_NAV_LINKS)[number]

export interface BrandIconProps {
  className?: string
}
