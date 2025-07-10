import React, { useLayoutEffect, useState } from "react"
import HeaderButton from "./ui/header-button"
import {
  ArrowRightIcon,
  BanknotesIcon,
  ChartBarIcon,
  ChatBubbleLeftIcon,
  ClockIcon,
} from "@heroicons/react/24/outline"
import Header from "./header/header"
import { motion } from "motion/react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

const content = [
  {
    icon: ClockIcon,
    title: "Save time",
    description: "Automate repetitive tasks and focus on what matters",
  },
  {
    icon: BanknotesIcon,
    title: "Cut costs",
    description: "Reduce overhead with 24/7 intelligent support",
  },
  {
    icon: ChartBarIcon,
    title: "Work smarter",
    description: "Leverage advanced analytics and tailored workflows",
  },
  {
    icon: ChatBubbleLeftIcon,
    title: "Engage better",
    description: "Tweak agent in real-time to engage with your audience",
  },
]

const SectionImpact = () => {
  const router = useRouter()
  const [shouldAnimate, setShouldAnimate] = useState(false)

  useLayoutEffect(() => {
    const timer = setTimeout(() => {
      setShouldAnimate(true)
    }, 300)

    return () => clearTimeout(timer)
  }, [])

  const buttonAnimationProps = shouldAnimate
    ? {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.5, delay: 0.5 },
      }
    : {
        initial: { opacity: 1, y: 0 },
        animate: { opacity: 1, y: 0 },
      }

  return (
    <div className="bg-background-secondary relative z-10 w-full py-16">
      <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-12 px-4">
        <Header
          title="Insights Like Never Before"
          subtitle="Access a detailed platform with in-depth analytics on posts, replies, and engagement. Review, edit, or approve every post before it goes live, ensuring your brand voice stays authentic while maintaining automation efficiency."
          size="xl"
          align="left"
          direction="row"
          headingLevel="h2"
          defaultView={true}
        >
          <motion.div
            {...buttonAnimationProps}
            className="flex flex-row justify-start gap-4 sm:justify-center lg:justify-start"
          >
            <Button
              variant="secondary"
              size="default"
              className="bg-accent-background hover:bg-accent col-span-2 border"
              onClick={() => router.push("/contact")}
            >
              Get in touch <ArrowRightIcon />
            </Button>
          </motion.div>
        </Header>
        <div className="bg-secondary/80 hidden h-fit w-full rounded-xl p-3 shadow-lg transition-all duration-300 sm:block">
          <div className="relative h-[350px] w-full overflow-hidden rounded-lg border md:h-[450px] lg:h-[550px] xl:h-[850px]">
            <Image
              src="/branding/internal/landing/dashboard-preview.png"
              alt="Analytics Dashboard"
              fill
              className="object-contain"
              priority
              quality={100}
            />
          </div>
        </div>
        <div className="flex flex-col gap-6 sm:flex-row md:gap-0 lg:gap-4">
          {content.map((item, index) => (
            <div
              className="group flex flex-row gap-3 md:pr-8 lg:pr-16"
              key={index}
            >
              <div className="bg-border relative hidden h-full w-px rounded-full sm:block">
                <div className="bg-muted-foreground group-hover:bg-secondary-foreground absolute top-12 left-0 h-4 w-px rounded-full transition-all duration-300 ease-in-out group-hover:top-7 group-hover:h-6"></div>
              </div>
              <div className="flex flex-1 flex-row gap-4 transition-all duration-300 ease-in-out group-hover:translate-y-1.25 sm:flex-col">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-start">
                    {React.createElement(item.icon, {
                      className: "w-6 h-6 text-foreground",
                    })}
                    <h3 className="text-md text-foreground font-medium">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {item.description}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default SectionImpact
