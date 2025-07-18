import logger from "@squib/logger"
import { startGettingLinkedinProfile, startGettingLinkedinPosts } from "../../../../../sigma-engine/src/platforms/linkedin/utils"

// LOG ON MODULE LOAD TO IDENTIFY WHICH VERSION IS BEING USED
logger.info("[BrightData LinkedIn] LinkedIn scraper module loaded - BRIGHTDATA ONLY VERSION (NO RAPID API)")

/**
 * BRIGHTDATA ONLY - LinkedIn Profile and Posts Scraper
 * This function exclusively uses BrightData API for LinkedIn scraping
 * NO RAPID API FUNCTIONALITY - COMPLETELY REMOVED
 */
export default async function scrapeLinkedIn(linkedinUrl: string) {
  logger.info(`[BrightData LinkedIn] Starting LinkedIn scraping for: ${linkedinUrl}`)

  try {
    // Validate LinkedIn URL
    if (!linkedinUrl || !linkedinUrl.includes('linkedin.com')) {
      throw new Error("Invalid LinkedIn URL - must contain 'linkedin.com'")
    }

    logger.info(`[BrightData LinkedIn] Initiating BrightData scraping jobs for: ${linkedinUrl}`)
    
    // BRIGHTDATA ONLY - Start both profile and posts scraping
    const [profileResult, postsResult] = await Promise.allSettled([
      startGettingLinkedinProfile(linkedinUrl),
      startGettingLinkedinPosts([linkedinUrl])
    ])

    // Check profile scraping result
    if (profileResult.status === 'rejected') {
      logger.error(`[BrightData LinkedIn] Profile scraping failed:`, profileResult.reason)
      throw new Error(`Profile scraping failed: ${profileResult.reason}`)
    }

    // Check posts scraping result
    if (postsResult.status === 'rejected') {
      logger.error(`[BrightData LinkedIn] Posts scraping failed:`, postsResult.reason)
      throw new Error(`Posts scraping failed: ${postsResult.reason}`)
    }

    logger.info(`[BrightData LinkedIn] Successfully initiated BrightData scraping jobs:`, {
      profileUrl: linkedinUrl,
      profileJob: profileResult.value,
      postsJob: postsResult.value,
    })

    return {
      data: {
        status: "brightdata_initiated",
        message: "BrightData LinkedIn scraping jobs initiated successfully. Data will be available via webhooks.",
        profileJobId: profileResult.value?.snapshotId || null,
        postsJobId: postsResult.value?.snapshotId || null,
        profileUrl: linkedinUrl,
        initiatedAt: new Date().toISOString(),
        scraper: "brightdata", // Explicitly mark as BrightData
      },
      error: null,
    }
  } catch (error) {
    logger.error(`[BrightData LinkedIn] FAILED to initiate BrightData scraping for ${linkedinUrl}:`, error)
    
    // Return error without any fallback to rapid API
    return {
      data: null,
      error: `BrightData LinkedIn scraping failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    }
  }
}

// TypeScript interfaces for LinkedIn data structure
// These are maintained for compatibility with existing code
export interface LinkedInProfile {
  about: string
  certifications: Certification[]
  city: string
  company: string
  company_description: string
  company_domain: string
  company_employee_count: number
  company_employee_range: string
  company_industry: string
  company_linkedin_url: string
  company_logo_url: string
  company_website: string
  company_year_founded: number
  connection_count: number
  country: string
  current_company_join_month: number
  current_company_join_year: number
  current_job_duration: string
  educations: Education[]
  email: string
  experiences: Experience[]
  first_name: string
  follower_count: number
  full_name: string
  headline: string
  hq_city: string
  hq_country: string
  hq_region: string
  is_creator: boolean
  is_influencer: boolean
  is_premium: boolean
  is_verified: boolean
  job_title: string
  languages: string[]
  last_name: string
  linkedin_url: string
  location: string
  phone: string
  profile_id: string
  profile_image_url: string
  public_id: string
  school: string
  skills: string
  state: string
  urn: string
}

interface Certification {
  authority: string
  issued: string
  name: string
  url: string
}

interface Education {
  activities: string
  date_range: string
  degree: string
  end_month: string
  end_year: number
  field_of_study: string
  school: string
  school_id: string
  school_linkedin_url: string
  school_logo_url: string
  start_month: string
  start_year: number
}

interface Experience {
  company: string
  company_id: string
  company_linkedin_url: string
  company_logo_url: string
  date_range: string
  description: string
  duration: string
  end_month: number | string
  end_year: number | string
  is_current: boolean
  job_type: string
  location: string
  skills: string
  start_month: number
  start_year: number
  title: string
}

const TESTING_DATA = {
  data: {
    data: {
      about:
        "A driven computer science student at Indiana University pursuing hands-on, dynamic experiences through entrepreneurial projects. Passionate about startups and innovation that shift the status quo. \n\nAlways eager to learn and excited for any opportunity to grow - feel free to reach out at contact@dominicclerici.com",
      certifications: [
        {
          authority: "freeCodeCamp",
          issued: "Oct 2022",
          name: "Data Analysis with Python",
          url: "https://freecodecamp.org/certification/dominicclerici/data-analysis-with-python-v7",
        },
      ],
      city: "Bloomington",
      company: "SquibLabs",
      company_description:
        "At SquibLabs, we're building agents that model human psychology at scale - starting with social media. We create 1 of 1 digital twins for platforms like X and LinkedIn through our 4-step curation process. ",
      company_domain: "heysquib.com",
      company_employee_count: 11,
      company_employee_range: "2-10",
      company_industry: "Technology, Information and Internet",
      company_linkedin_url: "https://www.linkedin.com/company/squiblabs",
      company_logo_url:
        "https://media.licdn.com/dms/image/v2/D560BAQGfUtIKOohTQQ/company-logo_400_400/company-logo_400_400/0/1727926813117/heysquib_logo?e=1756339200&v=beta&t=roPNd6Nya13UmHucMAoV0acI1msnf53kQtYZCaZg05Y",
      company_website: "https://heysquib.com",
      company_year_founded: 2024,
      connection_count: 592,
      country: "United States",
      current_company_join_month: 12,
      current_company_join_year: 2024,
      current_job_duration: "7 mos",
      educations: [
        {
          activities: "",
          date_range: "Aug 2022 - May 2026",
          degree: "Bachelor's degree",
          end_month: "May",
          end_year: 2026,
          field_of_study: "Computer Science",
          school: "Indiana University Bloomington",
          school_id: "3325",
          school_linkedin_url: "https://www.linkedin.com/company/3325/",
          school_logo_url:
            "https://media.licdn.com/dms/image/v2/C560BAQFonK534Iq8-Q/company-logo_200_200/company-logo_200_200/0/1631332394799?e=1756339200&v=beta&t=62jrXRUs25N-6KVEPn_3LmecUaqiFt2V1tdYnJ6ix8A",
          start_month: "Aug",
          start_year: 2022,
        },
        {
          activities:
            "Activities and societies: 2020 Cross country MVP, Programming club member.",
          date_range: "2018 - 2022",
          degree: "",
          end_month: "",
          end_year: 2022,
          field_of_study: "",
          school: "Miramonte High School",
          school_id: "33438416",
          school_linkedin_url: "https://www.linkedin.com/company/33438416/",
          school_logo_url:
            "https://media.licdn.com/dms/image/v2/C4E0BAQF_P-g2JEl2LQ/company-logo_200_200/company-logo_200_200/0/1630573913184?e=1756339200&v=beta&t=4_Mq-SKFCADUWsFOxncECrr54WskJWjPpKRbth8eEaU",
          start_month: "",
          start_year: 2018,
        },
      ],
      email: "contact@dominicclerici.com",
      experiences: [
        {
          company: "SquibLabs",
          company_id: "103698816",
          company_linkedin_url: "https://www.linkedin.com/company/103698816",
          company_logo_url:
            "https://media.licdn.com/dms/image/v2/D560BAQGfUtIKOohTQQ/company-logo_200_200/company-logo_200_200/0/1727926813117/heysquib_logo?e=1756339200&v=beta&t=DV2o89N_hu82H7FY5bnJfaOcd4YXaSx4UHj01nEITmI",
          date_range: "Dec 2024 - Present",
          description:
            "Full stack/ML.\n\nSquib Labs is an AI focused research lab, creating autonomous agents that model human behavior at scale.",
          duration: "7 mos",
          end_month: "",
          end_year: "",
          is_current: true,
          job_type: "Full-time",
          location: "Brooklyn, New York, United States · On-site",
          skills:
            "Full-Stack Development · Go (Programming Language) · TypeScript · Database Design · React.js · Web Design · PostgreSQL · Tailwind CSS · Machine Learning · Artificial Intelligence (AI)",
          start_month: 12,
          start_year: 2024,
          title: "Founding Engineer",
        },
        {
          company: "Artesian Builds",
          company_id: "",
          company_linkedin_url: "",
          company_logo_url: "",
          date_range: "May 2021 - Mar 2022",
          description:
            "- Participated in complete website overhaul using WordPress and Elementor, resulting in improved SEO, 40% decrease in load times, and increased customer engagement\n - Developed internal tool to analyze sponsor and partner data using Electron, Python, and PostgreSQL, providing insight and greater depth to management decisions\n - Developed internal tool with Python and PostgreSQL to track rapid changes in Twitch.tv content creators’ metrics (viewers, followers, subscribers), enabling effective prospecting\n - Obtained strong interpersonal, verbal communication, leadership, and collaboration skills",
          duration: "11 mos",
          end_month: 3,
          end_year: 2022,
          is_current: false,
          job_type: "Part-time",
          location: "Oakland, California, United States · On-site",
          skills:
            "JavaScript · Cascading Style Sheets (CSS) · Customer Experience · Divi · WordPress · Web Development · Project Management · Front-End Development · Database Design · Microsoft Excel · Teamwork · Python (Programming Language) · Design · Elementor · SQL · Search Engine Optimization (SEO) · Web Design · Leadership · React.js",
          start_month: 5,
          start_year: 2021,
          title: "Frontend Developer",
        },
        {
          company: "Goodwill Industries International",
          company_id: "24794",
          company_linkedin_url: "https://www.linkedin.com/company/24794",
          company_logo_url:
            "https://media.licdn.com/dms/image/v2/C560BAQGyQq9f3XB4NA/company-logo_200_200/company-logo_200_200/0/1651691229641/goodwill_industries_international_logo?e=1756339200&v=beta&t=7DNzjbU9VXZn9OKGgMBM2i08gc-v-ZJUvNBDVVxxs0o",
          date_range: "Mar 2021 - May 2021",
          description:
            "- Maintained shelf organization and cleanliness, creating a smoother customer experience.\n- Analyzed donations to determine value and likelihood of conversion, increasing store revenue.",
          duration: "3 mos",
          end_month: 5,
          end_year: 2021,
          is_current: false,
          job_type: "Part-time",
          location: "Walnut Creek, California, United States · On-site",
          skills:
            "Customer Experience · Inventory & Pricing Controls · Inventory Management · Stock Management · Customer Service · Inventory Control",
          start_month: 3,
          start_year: 2021,
          title: "Crew Member - General",
        },
      ],
      first_name: "Dominic",
      follower_count: 594,
      full_name: "Dominic Clerici",
      headline:
        "Founding Engineer @SquibLabs | Computer Science | Luddy School of Informatics",
      hq_city: "New York",
      hq_country: "US",
      hq_region: "New York",
      is_creator: false,
      is_influencer: false,
      is_premium: false,
      is_verified: true,
      job_title: "Founding Engineer",
      languages: [],
      last_name: "Clerici",
      linkedin_url: "https://www.linkedin.com/in/dominic-clerici/",
      location: "Bloomington, Indiana, United States",
      phone: "",
      profile_id: "897540848",
      profile_image_url:
        "https://media.licdn.com/dms/image/v2/D5603AQFClMYEUYB4Dw/profile-displayphoto-shrink_800_800/profile-displayphoto-shrink_800_800/0/1695410103052?e=1756339200&v=beta&t=EVWnL6rpqwTrIIeFUmywM32q8SmId7_dEAW1P3DV-LQ",
      public_id: "dominic-clerici",
      school: "Indiana University Bloomington",
      skills:
        "Machine Learning|Artificial Intelligence (AI)|Go (Programming Language)|PostgreSQL|Tailwind CSS|TypeScript|Full-Stack Development|Search Engine Optimization (SEO)|Front-End Development|Problem Solving|Project Management|React.js|Teamwork|Marketing|Database Design|Finance|Leadership|Team Building|Customer Experience|Design|WordPress|Elementor|Divi|SQL|Microsoft Excel|Web Design|Web Development|Customer Service|Inventory Management|Inventory Control|Inventory & Pricing Controls|Stock Management|English|Communication|Strategy|Analytical Skills|JavaScript|HTML|Cascading Style Sheets (CSS)|Python (Programming Language)|PyTorch|Node.js",
      state: "Indiana",
      urn: "ACoAADV_YvABXJMI9OAq-j2BezYxwPABrwv6XuU",
    },
    message: "ok",
  },
  error: null,
}

export { TESTING_DATA }

interface Certification {
  authority: string
  issued: string
  name: string
  url: string
}

interface Education {
  activities: string
  date_range: string
  degree: string
  end_month: string
  end_year: number
  field_of_study: string
  school: string
  school_id: string
  school_linkedin_url: string
  school_logo_url: string
  start_month: string
  start_year: number
}

interface Experience {
  company: string
  company_id: string
  company_linkedin_url: string
  company_logo_url: string
  date_range: string
  description: string
  duration: string
  end_month: number | string
  end_year: number | string
  is_current: boolean
  job_type: string
  location: string
  skills: string
  start_month: number
  start_year: number
  title: string
}

export interface LinkedInProfile {
  about: string
  certifications: Certification[]
  city: string
  company: string
  company_description: string
  company_domain: string
  company_employee_count: number
  company_employee_range: string
  company_industry: string
  company_linkedin_url: string
  company_logo_url: string
  company_website: string
  company_year_founded: number
  connection_count: number
  country: string
  current_company_join_month: number
  current_company_join_year: number
  current_job_duration: string
  educations: Education[]
  email: string
  experiences: Experience[]
  first_name: string
  follower_count: number
  full_name: string
  headline: string
  hq_city: string
  hq_country: string
  hq_region: string
  is_creator: boolean
  is_influencer: boolean
  is_premium: boolean
  is_verified: boolean
  job_title: string
  languages: string[]
  last_name: string
  linkedin_url: string
  location: string
  phone: string
  profile_id: string
  profile_image_url: string
  public_id: string
  school: string
  skills: string
  state: string
  urn: string
}
