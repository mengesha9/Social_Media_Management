import { DASHBOARD_NAV_LINKS } from "@/constants/ui/dashboard-ui-constants"

export type DashboardNavLink = (typeof DASHBOARD_NAV_LINKS)[number]

export interface BrandIconProps {
  className?: string
}

export interface Option {
  value: string
  label: string
  disable?: boolean
  /** fixed option that can't be removed. */
  fixed?: boolean
  /** Group the options by providing key. */
  [key: string]: string | boolean | undefined
}
