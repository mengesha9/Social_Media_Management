import { redirect } from "next/navigation"

export default async function OnboardingPage() {
  redirect("/onboarding/research")
}

// Old code commented out:
// import { OnboardingProvider } from "@/context/onboarding/onboarding-provider"
// import { OnboardingContent } from "@/features/onboarding/onboarding-content"
// import { OnboardingHeader } from "@/features/onboarding/onboarding-header"
// import { fetchOnboardingProcess } from "@/mutations/onboarding/fetchOnboardingProcess"
//
// export default async function OnboardingPage() {
//   const { data, error } = await fetchOnboardingProcess()
//
//   if (error) {
//     console.error(error)
//   }
//
//   const process = data?.process
//   const businessGoals = data?.businessGoals
//
//   return (
//     <OnboardingProvider
//       process={process ?? null}
//       businessGoals={businessGoals ?? null}
//     >
//       <div className="flex h-fit flex-col bg-gray-50">
//         <div className="grid h-fit min-h-screen grid-cols-12 p-8">
//           <div className="col-span-3 flex flex-col gap-8 pr-6">
//             <div className="sticky top-6 h-fit">
//               <OnboardingHeader />
//             </div>
//           </div>
//           <div className="col-span-9 flex flex-col rounded-md border border-gray-200 bg-white p-6">
//             <OnboardingContent />
//           </div>
//         </div>
//       </div>
//     </OnboardingProvider>
//   )
// }
