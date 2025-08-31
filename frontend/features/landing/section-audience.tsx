"use client"

import React, { memo } from "react"
import { motion, useScroll, useTransform } from "motion/react"
import { 
  UserGroupIcon, 
  ChartBarIcon, 
  RocketLaunchIcon,
  BuildingOffice2Icon,
  ClockIcon,
  BanknotesIcon,
  ChatBubbleLeftIcon
} from "@heroicons/react/24/outline"
import { SparklesIcon } from "@heroicons/react/24/solid"


const impactContent = [
  {
    icon: ClockIcon,
    title: "Scale Your Agency",
    description: "Manage unlimited client personas without expanding your team",
  },
  {
    icon: BanknotesIcon,
    title: "Higher Client ROI",
    description: "Deploy personas across client portfolios for 10x engagement growth",
  },
  {
    icon: ChartBarIcon,
    title: "Client Dashboards",
    description: "White-label analytics show measurable results to retain clients",
  },
  {
    icon: ChatBubbleLeftIcon,
    title: "Brand Consistency",
    description: "Each client persona maintains authentic voice across all touchpoints",
  },
]

const SectionAudience = memo(function SectionAudience() {
  const { scrollYProgress } = useScroll()
  
  // Parallax transforms for 3D effect
  const yParallaxFront = useTransform(scrollYProgress, [0, 1], [0, -30])
  const yParallaxBack = useTransform(scrollYProgress, [0, 1], [0, -50])
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [0.95, 1, 0.95])

  return (
    <section className="pt-12 pb-12 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-12 sm:gap-16 lg:flex-row lg:items-center">
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
          viewport={{ once: true }}
          className="lg:w-5/12"
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-medium text-foreground tracking-tight">
            Built specifically for agencies
          </h2>
          <p className="text-muted-foreground mt-4 text-base sm:text-lg">
            Squib empowers agencies to scale client success - deploy authentic digital personas that grow client brands 24/7 across every platform while maintaining agency control.
          </p>
        </motion.div>

        <motion.div 
          className="relative lg:w-7/12 h-72 sm:h-96 lg:h-80 lg:ml-16 overflow-hidden"
          style={{ scale }}
        >
          {/* Grid container with angled positioning like Sanity */}
          
          {/* Agencies - Square box, positioned in the middle of founders box */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0 }}
            viewport={{ once: true }}
            className="group absolute top-8 sm:top-12 right-8 sm:right-16 md:right-20 lg:right-24 w-28 h-28 sm:w-40 sm:h-40 md:w-44 md:h-44 lg:w-48 lg:h-48 z-10"
            style={{ y: yParallaxBack }}
          >
            <div 
              className="relative w-full h-full overflow-hidden transition-all duration-300 cursor-pointer"
              style={{
                backgroundImage: `url('/agency.jpg')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
            >
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-all duration-300" />
              <div className="absolute top-0 left-0 bg-background px-2 sm:px-4 py-1 sm:py-2 group-hover:bg-foreground group-hover:text-background transition-colors duration-300 z-10">
                <p className="text-[9px] sm:text-xs uppercase tracking-wider font-medium">
                  Agencies
                </p>
              </div>
            </div>
          </motion.div>


          {/* Founders - Square box, bottom-left */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
            viewport={{ once: true }}
            className="group absolute bottom-0 left-10 sm:left-16 md:left-20 lg:left-24 w-28 h-28 sm:w-40 sm:h-40 md:w-44 md:h-44 lg:w-48 lg:h-48 z-30"
            style={{ y: yParallaxFront }}
          >
            <div 
              className="relative w-full h-full overflow-hidden transition-all duration-300 cursor-pointer"
              style={{
                backgroundImage: `url('/founder.jpg')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
            >
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-all duration-300" />
              <div className="absolute bottom-0 left-0 bg-background px-2 sm:px-4 py-1 sm:py-2 group-hover:bg-foreground group-hover:text-background transition-colors duration-300 z-10">
                <p className="text-[9px] sm:text-xs uppercase tracking-wider font-medium">
                  Founders
                </p>
              </div>
            </div>
          </motion.div>

        </motion.div>
      </div>

      {/* Impact Content Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 sm:mt-24">
        <div className="flex flex-col gap-6 sm:flex-row md:gap-0 lg:gap-4">
          {impactContent.map((item, index) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              viewport={{ once: true }}
              className="group flex flex-row gap-3 md:pr-8 lg:pr-16"
            >
              <div className="bg-border relative hidden h-full w-px rounded-full sm:block">
                <div className="bg-muted-foreground group-hover:bg-secondary-foreground absolute top-12 left-0 h-4 w-px rounded-full transition-all duration-300 ease-in-out group-hover:top-7 group-hover:h-6"></div>
              </div>
              <div className="flex flex-1 flex-row gap-4 transition-all duration-300 ease-in-out group-hover:translate-y-1.25 sm:flex-col">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-start">
                    {React.createElement(item.icon, {
                      className: "w-5 h-5 sm:w-6 sm:h-6 text-foreground",
                    })}
                    <h3 className="text-sm sm:text-md text-foreground font-medium">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-muted-foreground text-xs sm:text-sm">
                    {item.description}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
})

SectionAudience.displayName = 'SectionAudience'

export default SectionAudience