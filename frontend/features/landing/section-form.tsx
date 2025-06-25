import React from "react"
import Header from "./header/header"

const SectionForm = () => {
  return (
    <div
      id="pricing"
      className="bg-background-secondary relative scroll-mt-20 overflow-hidden"
    >
      <div
        className="pointer-events-none absolute top-0 left-0 h-[60%] w-full opacity-20"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='12' cy='12' r='2' fill='rgba(100, 100, 100, 0.6)'/%3E%3C/svg%3E")`,
          backgroundSize: "24px 24px",
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
        }}
      />

      <div className="absolute inset-0 opacity-20">
        <div className="bg-primary absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-[180px]"></div>
      </div>

      <div className="relative z-10 w-full py-10 md:py-20">
        <div className="mx-auto flex w-full max-w-screen-lg flex-col gap-16 px-4">
          <Header
            title="Main Title Here"
            subtitle="Subtitle Here"
            size="xl"
            mode="default"
            className="text-left sm:text-center"
          />
          <div className="relative mx-auto w-full max-w-screen-lg">test</div>
        </div>
      </div>
    </div>
  )
}

export default SectionForm
