export type mediaSlugs =
  | "discord"
  | "telegram"
  | "facebook"
  | "instagram"
  | "linkedin"
  | "x"
  | "swarms"
  | "slack"

export type buildType = {
  slug: mediaSlugs
  name: string
  released: boolean
}
