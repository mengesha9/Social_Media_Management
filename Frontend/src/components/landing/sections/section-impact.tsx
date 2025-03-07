import React from "react"
import Button from "../ui/button"
import {
  ArrowRightIcon,
  BanknotesIcon,
  ChartBarIcon,
  ChatBubbleLeftIcon,
  ClockIcon,
} from "@heroicons/react/24/outline"
import Image from "next/image"
import Header from "../ui/header"
import { motion } from "motion/react"
import { useRouter } from "next/navigation"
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

  return (
    <div className="bg-[#FAFAFF] w-full py-16 z-10 relative">
      <div id="insights" className="absolute -top-20 left-0 w-10 h-10 z-50" />
      <div className="flex flex-col gap-12 w-full max-w-screen-xl mx-auto px-4">
        <Header
          title="Insights Like Never Before"
          subtitle="Access a detailed platform with in-depth analytics on posts, replies, top engagement, and sentiment. Use real data to make better decisions and drive conversions."
          size="xl"
          align="left"
          direction="row"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="flex flex-row gap-4 justify-start sm:justify-center lg:justify-start"
          >
            <Button
              variant="outline"
              size="sm"
              icon={ArrowRightIcon}
              className="w-fit mt-4 lg:mt-0"
              hoverEffect={false}
              onClick={() => {
                router.push("/accounts/sign-up")
              }}
            >
              Get Started
            </Button>
          </motion.div>
        </Header>
        <div className="hidden sm:block w-full h-fit p-2 bg-gray-100/80 rounded-md shadow-sm">
          <div className="w-full h-fit border border-gray-200 rounded-md overflow-hidden">
            <Image
              src="/branding/internal/landing/dashboard-preview.png"
              alt="Impact"
              width={3553}
              height={2943}
              className="object-cover"
            />
          </div>
        </div>
        <div className="flex flex-col gap-6 sm:flex-row md:gap-0 lg:gap-4">
          {content.map((item, index) => (
            <div
              className="group flex flex-row gap-3 md:pr-8 lg:pr-16"
              key={index}
            >
              <div className="hidden sm:block relative w-[1px] h-full rounded-full bg-gray-200">
                <div className="absolute top-12 left-0 h-4 group-hover:h-6 group-hover:top-7 transition-all duration-300 ease-in-out w-[1px] rounded-full bg-gray-400 group-hover:bg-gray-900"></div>
              </div>
              <div className="flex-1 flex flex-row sm:flex-col gap-4 group-hover:translate-y-[-5px] transition-all duration-300 ease-in-out">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-row gap-2 items-center sm:flex-col sm:items-start">
                    {React.createElement(item.icon, {
                      className: "w-6 h-6 text-gray-900",
                    })}
                    <h4 className="text-md font-medium text-gray-950">
                      {item.title}
                    </h4>
                  </div>
                  <p className="text-sm text-gray-600">{item.description}</p>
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
