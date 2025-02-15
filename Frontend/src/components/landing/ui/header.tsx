import { cn } from "@/lib/utils"
import { motion } from "motion/react"
import React from "react"

type HeaderProps = {
  title: string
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
      subtitle: "text-md sm:text-md sm:max-w-xl",
    },
    xl: {
      title: "text-2xl sm:text-4xl font-semibold max-w-5xl",
      subtitle: "text-md sm:text-md sm:max-w-xl",
    },
    lg: {
      title: "text-2xl font-semibold max-w-2xl",
      subtitle: "text-md max-w-xl",
    },
  }

  const titleClasses = sizeClasses[size].title
  const subtitleClasses = sizeClasses[size].subtitle

  return (
    <div
      className={cn(
        "flex gap-2 sm:gap-4",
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
            "text-gray-900 w-full tracking-tight",
            mode === "default" && "text-gray-900",
            mode === "white" && "text-white",
            align === "left" && "text-left",
            align === "center" && "text-start sm:text-center",
            direction === "row" &&
              "text-start sm:text-center w-[80%] sm:mx-auto lg:w-[30%] lg:text-start lg:mx-0",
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
            "text-gray-900 w-full tracking-tight",
            mode === "default" && "text-gray-900",
            mode === "white" && "text-white",
            align === "left" && "text-left",
            align === "center" && "text-start sm:text-center",
            direction === "row" &&
              "text-start sm:text-center w-[80%] sm:mx-auto lg:w-[30%] lg:text-start lg:mx-0",
            titleClassName
          )}
        >
          {title}
        </motion.h1>
      )}
      <div
        className={cn(
          "flex flex-col gap-4",
          direction === "row" && "mx-0 sm:mx-auto lg:w-[40%] lg:mx-0"
        )}
      >
        {defaultView ? (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className={cn(
              subtitleClasses,
              "text-gray-600 text-center w-full",
              mode === "default" && "text-gray-600",
              mode === "white" && "text-gray-300",
              align === "left" && "text-left sm:text-center lg:text-left",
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
              subtitleClasses,
              "text-gray-600 text-center w-full",
              mode === "default" && "text-gray-600",
              mode === "white" && "text-gray-300",
              align === "left" && "text-left sm:text-center lg:text-left",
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
