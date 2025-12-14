import { escape } from "html-escaper"

export interface EmailTemplateData {
  appUrl: string
  logoUrl?: string
  title: string
  content: string
  footerLinks?: Array<{
    text: string
    url: string
  }>
  unsubscribeUrl?: string
}

export const baseEmailTemplate = (data: EmailTemplateData): string => {
  const {
    appUrl,
    logoUrl = "https://heysquib.com/branding/internal/logo-desktop.svg",
    title,
    content,
    footerLinks = [],
    unsubscribeUrl,
  } = data

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="${logoUrl}" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      ${content}
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px; text-align: center;">
        ${footerLinks
          .map(
            (link) =>
              `<a href="${link.url}" style="color: #8b5cf6; text-decoration: none;">${escape(link.text)}</a>`,
          )
          .join(" | ")}
      </p>
      
      ${
        unsubscribeUrl
          ? `
        <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 20px;">
          You're receiving this email from Squib. 
          <a href="${unsubscribeUrl}" style="color: #9ca3af;">Unsubscribe</a>
        </p>
      `
          : ""
      }
    </div>
  `
}

export const featureHighlightBox = (
  features: Array<{ icon: string; title: string; description: string }>,
): string => {
  return `
    <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
      <table style="width: 100%;" cellpadding="0" cellspacing="0">
        ${features
          .map(
            (feature, idx) => `
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; ${idx < features.length - 1 ? "padding-bottom: 15px;" : ""}">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">${feature.icon}</div>
            </td>
            <td style="vertical-align: top; ${idx < features.length - 1 ? "padding-bottom: 15px;" : ""}">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">${escape(feature.title)}</strong>
              <span style="color: #6b7280; font-size: 14px;">
                ${escape(feature.description)}
              </span>
            </td>
          </tr>
        `,
          )
          .join("")}
      </table>
    </div>
  `
}

export const ctaButton = (
  text: string,
  url: string,
  variant: "primary" | "secondary" = "primary",
): string => {
  const styles =
    variant === "primary"
      ? "background-color: #8b5cf6; color: white;"
      : "background-color: #1a1a1a; color: white;"

  return `
    <div style="text-align: center; margin: 30px 0;">
      <a href="${url}" 
         style="${styles} padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
        ${escape(text)}
      </a>
    </div>
  `
}

export const alertBox = (
  message: string,
  type: "info" | "warning" | "success" = "info",
): string => {
  const colors = {
    info: { bg: "#fef3c7", text: "#92400e" },
    warning: { bg: "#fee2e2", text: "#991b1b" },
    success: { bg: "#f0fdf4", text: "#065f46" },
  }

  const color = colors[type]

  return `
    <div style="background-color: ${color.bg}; border-radius: 8px; padding: 20px; margin: 25px 0;">
      <p style="color: ${color.text}; font-size: 16px; margin: 0;">
        ${message}
      </p>
    </div>
  `
}

export const testimonialBox = (quote: string, author: string): string => {
  return `
    <div style="background-color: #f9fafb; border-left: 4px solid #8b5cf6; padding: 15px; margin: 20px 0;">
      <p style="color: #1a1a1a; font-size: 15px; font-style: italic; margin: 0;">
        "${escape(quote)}" - ${escape(author)}
      </p>
    </div>
  `
}
