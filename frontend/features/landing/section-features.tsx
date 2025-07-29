import {
  MagnifyingGlassIcon,
  WindowIcon,
  ClipboardIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline"
import { UserSearchIcon, Bot } from "lucide-react"
import React from "react"
import FeaturesMobile from "./features-mobile"
import { motion } from "motion/react"
import Image from "next/image"

const content: {
  icon: React.ElementType
  title: string
  description: string
}[] = [
  {
    icon: Bot,
    title: "Multiple Digital Twins",
    description:
      "Run multiple agents simultaneously across platforms to amplify your reach. Test different strategies, voices, and engagement patterns to discover what drives the most growth.",
  },
  {
    icon: CheckCircleIcon,
    title: "Complete Control",
    description:
      "Choose between full automation or approve every post. Set posting frequency, engagement levels, and personality traits with precision sliders.",
  },
  {
    icon: MagnifyingGlassIcon,
    title: "Talk to Your Twin",
    description:
      "Chat directly with your AI twin to test responses, refine personality, and ensure it truly sounds like you. Fine-tune every interaction until it's perfect.",
  },
  {
    icon: UserSearchIcon,
    title: "Smart Targeting",
    description:
      "AI analyzes your audience and engages with the right people at the right time. Build genuine connections that convert to customers.",
  },
  {
    icon: WindowIcon,
    title: "24/7 Brand Growth",
    description:
      "Your twins work around the clock across time zones. Wake up to new followers, leads, and opportunities generated while you sleep.",
  },
  {
    icon: ClipboardIcon,
    title: "Cross-Platform Deploy",
    description:
      "Launch on LinkedIn and X/Twitter simultaneously. Manage all your digital twins from one dashboard with unified analytics.",
  },
]

const SectionFeatures = () => {
  return (
    <section id="features" className="pt-12 pb-6 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          viewport={{ once: true, margin: "0px" }}
          className="mb-12"
        >
          <span className="text-primary font-medium text-sm sm:text-base">Platform Features</span>
          <h2 className="text-3xl sm:text-4xl font-medium tracking-tight md:text-5xl lg:text-6xl mt-2 mb-3 sm:mb-4">
            Everything You Need to Scale
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg md:text-xl lg:mx-0 !leading-7 sm:!leading-8 sm:max-w-2xl">
            Deploy intelligent agents across platforms that analyze your voice and engage authentically. One platform to manage, schedule, and grow your entire digital presence.
          </p>
        </motion.div>

        <FeaturesMobile />
        <ul className="hidden grid gap-6 lg:grid-cols-2 sm:grid">
          {content.slice(0, 4).map((item, index) => (
            <motion.li
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ 
                duration: 0.15, 
                delay: 0,
                ease: "easeOut"
              }}
              viewport={{ once: true, margin: "0px" }}
              className="relative bg-muted/30 hover:bg-muted/50 hover:shadow-md rounded-lg border border-border overflow-hidden"
              style={{ backfaceVisibility: 'hidden', willChange: 'opacity, transform' }}
            >
              <article className="group flex h-full">
                <div className="p-4 sm:p-6 lg:p-8 flex-1">
                  <div className="flex justify-between">
                    <p className="text-xs sm:text-sm font-medium mb-2 text-muted-foreground uppercase tracking-wider">
                      {item.title}
                    </p>
                  </div>
                  <p className="text-lg sm:text-xl font-semibold mb-2 sm:mb-3">
                    {item.title}
                  </p>
                  <p className="text-muted-foreground text-xs sm:text-sm lg:pr-12">
                    {item.description}
                  </p>
                </div>
                <div className="relative aspect-square w-2/5 sm:w-1/3 flex-shrink-0 flex items-center justify-center">
                  {item.icon === CheckCircleIcon ? (
                    <div className="absolute inset-2 rounded-xl overflow-hidden shadow-2xl border border-border/50 bg-background">
                      <Image
                        src="/control.png"
                        alt="Complete Control"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 50vw, 33vw"
                        priority={index < 2}
                        loading={index < 2 ? "eager" : "lazy"}
                        placeholder="blur"
                        blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                      />
                    </div>
                  ) : item.icon === Bot ? (
                    <div className="absolute inset-2 rounded-xl overflow-hidden shadow-2xl border border-border/50 bg-background">
                      <Image
                        src="/multi.png"
                        alt="Multiple Digital Twins"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 50vw, 33vw"
                        priority={index < 2}
                        loading={index < 2 ? "eager" : "lazy"}
                        placeholder="blur"
                        blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                      />
                    </div>
                  ) : item.icon === MagnifyingGlassIcon ? (
                    <div className="absolute inset-2 rounded-xl overflow-hidden shadow-2xl border border-border/50 bg-background">
                      <Image
                        src="/chat.png"
                        alt="Talk to Your Twin"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 50vw, 33vw"
                        priority={index < 2}
                        loading={index < 2 ? "eager" : "lazy"}
                        placeholder="blur"
                        blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                      />
                    </div>
                  ) : item.icon === UserSearchIcon ? (
                    <div className="absolute inset-2 rounded-xl overflow-hidden shadow-2xl border border-border/50 bg-background">
                      <Image
                        src="/smart.png"
                        alt="Smart Targeting"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 50vw, 33vw"
                        priority={index < 2}
                        loading={index < 2 ? "eager" : "lazy"}
                        placeholder="blur"
                        blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACETMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                      />
                    </div>
                  ) : (
                    <div className="absolute inset-4 flex items-center justify-center bg-primary/10 rounded-lg">
                      {React.createElement(item.icon, {
                        className: "w-8 h-8 sm:w-10 sm:h-10 stroke-[1.5] text-primary",
                      })}
                    </div>
                  )}
                </div>
              </article>
            </motion.li>
          ))}
          {content.slice(4).map((item, index) => (
            <motion.li
              key={index + 4}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ 
                duration: 0.15, 
                delay: 0,
                ease: "easeOut"
              }}
              viewport={{ once: true, margin: "0px" }}
              className="relative bg-muted/30 lg:col-span-2 hover:bg-muted/50 hover:shadow-md rounded-lg border border-border overflow-hidden"
              style={{ backfaceVisibility: 'hidden', willChange: 'opacity, transform' }}
            >
              <article className="group flex h-full w-full flex-col lg:flex-row">
                <div className="w-full p-4 sm:p-6 lg:p-8 lg:w-2/3">
                  <div className="flex justify-between">
                    <p className="text-xs sm:text-sm font-medium mb-2 text-muted-foreground uppercase tracking-wider">
                      {item.title}
                    </p>
                  </div>
                  <p className="text-xl sm:text-2xl font-semibold mb-2 sm:mb-3">
                    {item.title}
                  </p>
                  <p className="text-muted-foreground text-sm sm:text-base lg:pr-12">
                    {item.description}
                  </p>
                </div>
                <div className="relative aspect-[3/2] sm:aspect-[5/2] shrink-0 flex-grow lg:h-full lg:w-1/3">
                  {item.icon === WindowIcon ? (
                    <div className="absolute inset-4 rounded-lg overflow-hidden shadow-2xl border border-border/50 bg-background">
                      <Image
                        src="/engagement.png"
                        alt="24/7 Brand Growth"
                        fill
                        className="object-cover"
                        sizes="(max-width: 1024px) 100vw, 33vw"
                        priority={false}
                        loading="lazy"
                        placeholder="blur"
                        blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                      />
                    </div>
                  ) : item.icon === ClipboardIcon ? (
                    <div className="absolute inset-4 rounded-lg overflow-hidden shadow-2xl border border-border/50 bg-background">
                      <Image
                        src="/platform.png"
                        alt="Cross-Platform Deploy"
                        fill
                        className="object-cover"
                        sizes="(max-width: 1024px) 100vw, 33vw"
                        priority={false}
                        loading="lazy"
                        placeholder="blur"
                        blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                      />
                    </div>
                  ) : (
                    <div className="absolute inset-4 flex items-center justify-center bg-primary/10 rounded-lg">
                      {React.createElement(item.icon, {
                        className: `${
                          item.icon === Bot ? "w-12 h-12 sm:w-16 sm:h-16" : "w-10 h-10 sm:w-14 sm:h-14"
                        } stroke-[1.5] text-primary`,
                      })}
                    </div>
                  )}
                </div>
              </article>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default SectionFeatures
