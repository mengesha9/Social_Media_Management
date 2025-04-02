import SectionLayout from "@/components/layout/section-layout"
import { cn } from "@/lib/utils"

const StandardHeader = ({
  title,
  subtitle = "",
  children,
  className,
  size = "sm",
  headerGap = "sm",
  containerGap = "none",
  direction = "row",
  theme = "light",
  horizontalPadding = "none",
  headerClassName,
}: {
  title: string
  subtitle?: string
  children?: React.ReactNode
  className?: string
  size?: "xs" | "sm" | "md" | "lg"
  containerGap?: "xs" | "sm" | "md" | "lg" | "none"
  headerGap?: "sm" | "md" | "lg" | "none"
  direction?: "row" | "column"
  theme?: "light" | "dark"
  horizontalPadding?: "xs" | "sm" | "md" | "lg" | "none"
  headerClassName?: string
}) => {
  const headerGapClasses = {
    none: "justify-center",
    sm: "gap-1",
    md: "gap-2",
    lg: "gap-3",
  }

  const headerStyleClasses = {
    xs: {
      header: `text-sm font-medium ${
        theme === "dark" ? "text-white" : "text-gray-900"
      }`,
      subtitle: `text-xs ${
        theme === "dark" ? "text-gray-500" : "text-gray-500"
      }`,
    },
    sm: {
      header: `text-lg font-medium ${
        theme === "dark" ? "text-white" : "text-gray-900"
      }`,
      subtitle: `text-sm ${
        theme === "dark" ? "text-gray-500" : "text-gray-500"
      }`,
    },
    md: {
      header: `text-xl font-semibold ${
        theme === "dark" ? "text-white" : "text-gray-900"
      }`,
      subtitle: `text-base ${
        theme === "dark" ? "text-gray-500" : "text-gray-500"
      }`,
    },
    lg: {
      header: `text-2xl font-semibold ${
        theme === "dark" ? "text-white" : "text-gray-900"
      }`,
      subtitle: `text-base ${
        theme === "dark" ? "text-gray-500" : "text-gray-500"
      }`,
    },
  }

  const effectiveGap = subtitle ? headerGap : "none"
  const headerGapClass = headerGapClasses[effectiveGap]
  const headerStyleClass = headerStyleClasses[size]

  return (
    <SectionLayout
      flexDirection={direction}
      horizontalPadding={horizontalPadding}
      gap={containerGap}
      className={className}
    >
      <SectionLayout
        flexDirection="column"
        gap="none"
        className={headerGapClass}
        horizontalPadding="none"
      >
        <h2 className={cn(`${headerStyleClass.header} ${headerClassName}`)}>
          {title}
        </h2>
        {subtitle && (
          <p className={cn(headerStyleClass.subtitle)}>{subtitle}</p>
        )}
      </SectionLayout>
      {children}
    </SectionLayout>
  )
}

export default StandardHeader
