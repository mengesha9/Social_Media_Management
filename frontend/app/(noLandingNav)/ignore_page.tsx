// // import LandingMain from "@/features/landing/landing-main"
// // import Script from "next/script"
// import type { Metadata } from "next"
// import LandingHeader from "@/features/NEW_landing/header/landing-header"
// import LandingHero from "@/features/NEW_landing/landing-hero"
// import LandingFeatures from "@/features/NEW_landing/landing-features"

// // Structured data for Software Application
// // const softwareApplicationData = {
// //   "@context": "https://schema.org",
// //   "@type": "SoftwareApplication",
// //   name: "Persona by Squib",
// //   applicationCategory: "BusinessApplication",
// //   operatingSystem: "Web Browser",
// //   description:
// //     "Curated digital personas for Twitter automation. Automates posting, engagement, and growth on social media.",
// //   url: "https://www.heysquib.com",
// //   provider: {
// //     "@type": "Organization",
// //     name: "Squib",
// //     url: "https://www.heysquib.com",
// //   },
// //   offers: {
// //     "@type": "Offer",
// //     description: "AI Twitter automation service",
// //   },
// // }

// // // Structured data for FAQ
// // const faqData = {
// //   "@context": "https://schema.org",
// //   "@type": "FAQPage",
// //   mainEntity: [
// //     {
// //       "@type": "Question",
// //       name: "What is an AI digital twin for Twitter?",
// //       acceptedAnswer: {
// //         "@type": "Answer",
// //         text: "An AI digital twin is a curated AI agent that mimics a person's posting style, engages with your audience, and grows your Twitter presence automatically. It posts, likes, comments, and replies in your voice and style.",
// //       },
// //     },
// //     {
// //       "@type": "Question",
// //       name: "How quickly can I deploy my AI Twitter agent?",
// //       acceptedAnswer: {
// //         "@type": "Answer",
// //         text: "You can deploy your custom AI Twitter agent in 60 seconds. Our AI engineers build you a personalized digital twin that starts automating your social media immediately.",
// //       },
// //     },
// //     {
// //       "@type": "Question",
// //       name: "What does the AI agent automate on Twitter?",
// //       acceptedAnswer: {
// //         "@type": "Answer",
// //         text: "The AI agent automates posting, liking, commenting, replying, interacting, messaging, and growing your Twitter presence. It acts just like you - scrolling on Twitter reasoning as if you would.",
// //       },
// //     },
// //   ],
// // }

// export const metadata: Metadata = {
//   title: "Persona by Squib",
//   description:
//     "We build digital twins of companies and brands to grow them hands free on social media. Our agents post, comment, and engage just like you.",
// }

// export default function Home() {
//   return (
//     <>
//       {/* // ? temporarily commenting until I can understand why we do it like this
//       <Script
//         id="software-application-schema"
//         type="application/ld+json"
//         strategy="beforeInteractive"
//       >
//         {JSON.stringify(softwareApplicationData)}
//       </Script>
//       <Script
//         id="faq-schema"
//         type="application/ld+json"
//         strategy="beforeInteractive"
//       >
//         {JSON.stringify(faqData)}
//       </Script>
//       <LandingMain /> */}

//       {/* // ! start of new landing page */}
//       <LandingHeader />
//       <main>
//         <LandingHero />
//         <LandingFeatures />
//       </main>
//     </>
//   )
// }
