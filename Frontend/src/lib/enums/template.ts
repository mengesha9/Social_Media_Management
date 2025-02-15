import getPublicUrl from "../getPublicUrl"

export enum TemplateType {
  X = "X",
  INSTAGRAM = "Instagram",
  FACEBOOK = "Facebook",
  LINKEDIN = "LinkedIn",
  YOUTUBE = "YouTube",
  NOT_FOUND = "Not Found",
}

export const TemplateTypeIcons = {
  [TemplateType.X]: `${getPublicUrl()}/branding/external/x.svg`,
  [TemplateType.INSTAGRAM]: `${getPublicUrl()}/branding/external/instagram.svg`,
  [TemplateType.FACEBOOK]: `${getPublicUrl()}/branding/external/facebook.svg`,
  [TemplateType.LINKEDIN]: `${getPublicUrl()}/branding/external/linkedin.svg`,
  [TemplateType.YOUTUBE]: `${getPublicUrl()}/branding/external/youtube.svg`,
  [TemplateType.NOT_FOUND]: `${getPublicUrl()}/branding/internal/logo.png`,
}
