export type NavigationLink = {
  label: string
  href: string
  iconName: string
  external: boolean
  variant: "default" | "danger"
  separator?: boolean
}
