import React from "react"
import Header from "../ui/header"
import Image from "next/image"

const content = [
  {
    images: [
        "/branding/external/landing/market/frame-2.svg",
        "/branding/external/landing/market/frame-1.png",
    ],
    title: "No coding required",
    description:
      "Use your own data to train and teach your AI agent to act like you would. Personalize your agent for your business",
  },
  {
    images: [
      "/branding/external/landing/market/frame-3.svg",
      "/branding/external/landing/market/frame-4.svg",
    ],
    title: "Templates to get you started",
    description:
      "Quickly customize any of our templates to fit your needs. Our library of ready-to-go agents makes it effortless.",
  },
  {
    images: [
      "/branding/external/landing/market/frame-5.svg",
      "/branding/external/landing/market/frame-6.svg",
    ],
    title: "Engage with a wider audience",
    description:
      "Stay connected with your audience without being online around the clock—your agent is always ready to handle the task!",
  },
]

const SectionMarketing = () => {
  return (
    <div className="flex flex-col gap-16 w-full max-w-screen-lg mx-auto px-4">
      <Header
        title="Built for every marketer"
        subtitle="Automate routine task with AI that is available 24/7. Put your processes on autopilot"
        size="xl"
      />
      <div className="flex flex-row gap-8">
        {content.map((item) => (
          <div
            key={item.title}
            className="flex flex-col gap-4 border border-gray-200 rounded-lg p-4 bg-white"
          >
            <div className="flex flex-row gap-2">
              {item.images.map((image, index) => (
                <div key={index} className="h-24 w-24">
                  <Image
                    src={image}
                    alt="Marketing"
                    width={100}
                    height={100}
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-md font-semibold">{item.title}</h3>
              <p className="text-sm text-gray-600">{item.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default SectionMarketing
