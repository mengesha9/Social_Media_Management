"use client"

import { Toaster as Sonner, ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group pointer-events-auto"
      style={
        {
          "--success-background": "var(--color-success-background)",
          "--success-foreground": "var(--color-success-foreground)",
          "--success-border": "var(--color-success-border)",

          "--warning-background": "var(--color-warning-background)",
          "--warning-foreground": "var(--color-warning-foreground)",
          "--warning-border": "var(--color-warning-border)",

          "--error-background": "var(--color-destructive-background)",
          "--error-foreground": "var(--color-destructive-foreground)",
          "--error-border": "var(--color-destructive-border)",

          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
