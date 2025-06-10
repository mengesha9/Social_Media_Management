import { cn } from "@/utils/ui/utils"
import { motion } from "motion/react"
import React from "react"

type HeaderProps = {
  title: React.ReactNode
  subtitle?: string
  size?: "2xl" | "xl" | "lg"
  mode?: "default" | "white"
  className?: string
  titleClassName?: string
  subtitleClassName?: string
  align?: "center" | "left"
  children?: React.ReactNode
  direction?: "column" | "row"
  defaultView?: boolean
}

const Header = ({
  title,
  subtitle,
  size = "2xl",
  mode = "default",
  className,
  titleClassName,
  subtitleClassName,
  align = "center",
  children,
  direction = "column",
  defaultView = false,
}: HeaderProps) => {
  const sizeClasses = {
    "2xl": {
      title:
        "text-5xl font-medium sm:text-7xl sm:max-w-5xl sm:font-normal mb-4 sm:mb-0",
    },
    xl: {
      title: "text-2xl sm:text-4xl font-semibold max-w-5xl",
    },
    lg: {
      title: "text-2xl font-semibold max-w-2xl",
    },
  }

  const titleClasses = sizeClasses[size].title

  return (
    <div
      className={cn(
        "flex w-full gap-2 sm:gap-4",
        direction === "column" && "flex-col",
        direction === "row" && "flex-col lg:flex-row lg:justify-between",
        align === "center" && "items:start sm:items-center",
        align === "left" && "items-start",
        className
      )}
    >
      {defaultView ? (
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75 }}
          className={cn(
            titleClasses,
            "text-foreground tracking-tight",
            mode === "default" && "text-foreground",
            mode === "white" && "text-primary-foreground",
            align === "left" && "text-left",
            align === "center" && "text-start sm:text-center",
            direction === "row" &&
              "w-[80%] text-start sm:mx-auto sm:text-center lg:mx-0 lg:w-[30%] lg:text-start",
            titleClassName
          )}
        >
          {title}
        </motion.h1>
      ) : (
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75 }}
          className={cn(
            titleClasses,
            "text-foreground tracking-tight",
            mode === "default" && "text-foreground",
            mode === "white" && "text-primary-foreground",
            align === "left" && "text-left",
            align === "center" && "text-start sm:text-center",
            direction === "row" &&
              "w-[80%] text-start sm:mx-auto sm:text-center lg:mx-0 lg:w-[30%] lg:text-start",
            titleClassName
          )}
        >
          {title}
        </motion.h1>
      )}
      <div
        className={cn(
          "flex max-w-full flex-col gap-4",
          direction === "row" && "mx-0 sm:mx-auto lg:mx-0"
        )}
      >
        {defaultView ? (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className={cn(
              "text-md text-muted-foreground max-w-full overflow-hidden break-words hyphens-auto",
              mode === "default" && "text-muted-foreground",
              mode === "white" && "text-primary-foreground/80",
              align === "left" && "text-left",
              align === "center" && "text-start sm:text-center",
              subtitleClassName
            )}
          >
            {subtitle}
          </motion.p>
        ) : (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className={cn(
              "text-md text-muted-foreground max-w-full overflow-hidden break-words hyphens-auto",
              mode === "default" && "text-muted-foreground",
              mode === "white" && "text-primary-foreground/80",
              align === "left" && "text-left",
              align === "center" && "text-start sm:text-center",
              subtitleClassName
            )}
          >
            {subtitle}
          </motion.p>
        )}
        {children}
      </div>
    </div>
  )
}

export default Header
