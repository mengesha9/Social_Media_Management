export type NavigationLink = {
  label: string
  href?: string
  iconName: string
  external?: boolean
  variant?: "default" | "danger"
  separator?: boolean
}

export type SettingsParamPage = "account" | "subscription" | "security"

export type SettingsLink = {
  label: string
  pageParam: SettingsParamPage
}
