import logger from "@squib/logger"
import { ApifyClient } from "apify-client"
import fs from "fs"
import { getCookieManager } from "../platforms/linkedin/cookie-manager"
import { ScrapedLinkedInProfile } from "../platforms/linkedin/types"

interface ApifyTimePeriod {
  startDate?: { month?: number; year?: number }
  endDate?: { month?: number; year?: number } | null
}

interface ApifyCompany {
  url?: string
  name?: string
  logo?: string
}

interface ApifyPosition {
  title?: string
  companyName?: string
  company?: string | ApifyCompany
  location?: string
  locationName?: string
  startDate?: string
  endDate?: string
  timePeriod?: ApifyTimePeriod
  description?: string
  insights?: string
  companyId?: string
  companyUrl?: string
  companyLogoUrl?: string
  duration?: string
}

interface ApifyEducation {
  schoolName?: string
  school?: string
  degree?: string
  degreeName?: string
  fieldOfStudy?: string
  field?: string
  startDate?: string
  endDate?: string
  description?: string
  schoolUrl?: string
  schoolLogoUrl?: string
}

interface ApifyLanguage {
  name?: string
  title?: string
  proficiency?: string
  subtitle?: string
}

interface ApifyProject {
  title?: string
  startDate?: string
  endDate?: string
  description?: string
}

interface ApifyActivity {
  interaction?: string
  link?: string
  title?: string
  img?: string
  id?: string
}

interface ApifyProfileResponse {
  profileId?: string
  linkedinId?: string
  linkedinNumId?: string
  publicIdentifier?: string
  firstName?: string
  lastName?: string
  fullName?: string
  name?: string
  headline?: string
  tagline?: string
  summary?: string
  about?: string
  location?: string
  locationName?: string
  geoLocationName?: string
  city?: string
  countryCode?: string
  country_code?: string
  profilePicture?: string
  profilePictureUrl?: string
  avatar?: string
  img?: string
  backgroundImage?: string
  backgroundImageUrl?: string
  bannerImage?: string
  banner_image?: string
  followersCount?: number
  followers?: number
  connectionsCount?: number
  connections?: number
  positions?: ApifyPosition[]
  experience?: ApifyPosition[]
  educations?: ApifyEducation[]
  education?: ApifyEducation[]
  languages?: ApifyLanguage[]
  skills?: Array<string | { name?: string; endorsements?: number; experiences?: string | number }>
  projects?: ApifyProject[]
  organizations?: Array<{
    title?: string
    membershipType?: string
    membership_type?: string
    startDate?: string
    start_date?: string
    endDate?: string
    end_date?: string
    description?: string
    membershipNumber?: string
    membership_number?: string
  }>
  honorsAndAwards?: unknown
  honors_and_awards?: unknown
  recommendations?: string[]
  recommendationsCount?: number
  recommendations_count?: number
  activity?: ApifyActivity[]
  activities?: ApifyActivity[]
  similarProfiles?: unknown[]
  similar_profiles?: unknown[]
  bioLinks?: Array<{ title?: string; link?: string; url?: string }>
  bio_links?: Array<{ title?: string; link?: string; url?: string }>
  defaultAvatar?: boolean
  default_avatar?: boolean
  memorializedAccount?: boolean
  memorialized_account?: boolean
  currentCompany?: {
    name?: string
    companyId?: string
    company_id?: string
    title?: string
    location?: string
  }
  current_company?: {
    name?: string
    companyId?: string
    company_id?: string
    title?: string
    location?: string
  }
  url?: string
  profileUrl?: string
  error?: string | { message?: string }
}

export class ApifyLinkedInProfileScraper {
  private client: ApifyClient
  private actorId = "curious_coder/linkedin-profile-scraper"

  constructor() {
    const apiToken = process.env.APIFY_API_TOKEN
    if (!apiToken) {
      throw new Error("APIFY_API_TOKEN environment variable not found")
    }
    this.client = new ApifyClient({
      token: apiToken,
    })
  }

  async scrapeProfile(profileUrl: string): Promise<ScrapedLinkedInProfile> {
    logger.info(`[ApifyLinkedInProfileScraper] Starting profile scrape for: ${profileUrl}`)

    const cookieManager = getCookieManager()
    const account = cookieManager.getNextAccount()

    if (!account) {
      logger.error("[ApifyLinkedInProfileScraper] No LinkedIn accounts available")
      throw new Error("No LinkedIn accounts available for scraping")
    }

    logger.info(`[ApifyLinkedInProfileScraper] Using account: ${account.id}`)

    const input = {
      cookie: account.cookies,
      urls: [profileUrl],
      userAgent: account.userAgent,
      proxy: {
        useApifyProxy: true,
        apifyProxyCountry: "US",
      },
      scrapeCompany: false,
      minDelay: 15,
      maxDelay: 60,
    }

    try {
      const run = await this.client.actor(this.actorId).call(input)

      await this.client.run(run.id).waitForFinish()

      const runInfo = await this.client.run(run.id).get()
      if (runInfo && (runInfo.status === "FAILED" || runInfo.status === "ABORTED")) {
        const runInfoAny = runInfo as unknown as { statusData?: { errorMessage?: string } }
        const errorMessage = runInfoAny.statusData?.errorMessage || "Unknown error from Apify actor"
        logger.error(`[ApifyLinkedInProfileScraper] Actor run failed: ${errorMessage}`)
        cookieManager.markAccountFailed(account.id, "rate_limit")
        throw new Error(`LinkedIn profile scraping failed: ${errorMessage}`)
      }

      const { items } = await this.client.dataset(run.defaultDatasetId).listItems()

      if (!items || items.length === 0) {
        logger.error("[ApifyLinkedInProfileScraper] No data returned from actor")
        throw new Error("No data returned from LinkedIn profile scraper")
      }

      const profileData = items[0] as ApifyProfileResponse

      logger.info(
        "[ApifyLinkedInProfileScraper] Profile data keys:",
        JSON.stringify(Object.keys(profileData)),
      )

      // write this to a file for debugging
      fs.writeFileSync("apify-profile-data-raw.json", JSON.stringify(profileData, null, 2))

      if (profileData.error) {
        const errorMessage =
          typeof profileData.error === "string"
            ? profileData.error
            : profileData.error.message || "Unknown error from Apify"

        if (
          errorMessage.toLowerCase().includes("auth") ||
          errorMessage.toLowerCase().includes("login") ||
          errorMessage.toLowerCase().includes("session")
        ) {
          cookieManager.markAccountFailed(account.id, "auth_error")
        } else {
          cookieManager.markAccountFailed(account.id, "rate_limit")
        }

        logger.error(`[ApifyLinkedInProfileScraper] Actor returned error: ${errorMessage}`)
        throw new Error(`LinkedIn profile scraping failed: ${errorMessage}`)
      }

      cookieManager.resetGlobalCooldown()

      const transformedProfile = this.transformToScrapedLinkedInProfile(profileData, profileUrl)
      fs.writeFileSync(
        "apify-profile-data-transformed.json",
        JSON.stringify(transformedProfile, null, 2),
      )

      logger.info(
        `[ApifyLinkedInProfileScraper] Successfully scraped profile: ${transformedProfile.name}`,
      )
      return transformedProfile
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes("rate") || error.message.includes("limit"))
      ) {
        cookieManager.markAccountFailed(account.id, "rate_limit")
      }

      logger.error(`[ApifyLinkedInProfileScraper] Failed to scrape profile:`, error)
      throw error
    }
  }

  private formatTimePeriodDate(date?: { month?: number; year?: number }): string {
    if (!date || !date.year) return ""
    if (date.month) {
      const monthNames = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ]
      return `${monthNames[date.month - 1]} ${date.year}`
    }
    return `${date.year}`
  }

  private getCompanyName(company?: string | ApifyCompany): string {
    if (!company) return ""
    if (typeof company === "string") return company
    return company.name || ""
  }

  private getCompanyUrl(company?: string | ApifyCompany): string {
    if (!company || typeof company === "string") return ""
    return company.url || ""
  }

  private getCompanyLogo(company?: string | ApifyCompany): string | null {
    if (!company || typeof company === "string") return null
    return company.logo || null
  }

  private extractSkills(
    skills?: Array<
      string | { name?: string; endorsements?: number; experiences?: string | number }
    >,
  ): string[] {
    if (!skills || skills.length === 0) return []

    const skillNames = skills
      .map((skill) => {
        if (typeof skill === "string") return skill
        return skill.name || ""
      })
      .filter(Boolean)

    // Remove duplicates
    return [...new Set(skillNames)]
  }

  private transformToScrapedLinkedInProfile(
    data: ApifyProfileResponse,
    inputUrl: string,
  ): ScrapedLinkedInProfile {
    const firstName = data.firstName || ""
    const lastName = data.lastName || ""
    const fullName =
      data.fullName || data.name || (firstName && lastName ? `${firstName} ${lastName}` : "")

    const positions = data.positions || data.experience || []
    const educations = data.educations || data.education || []
    const currentPosition = positions[0]

    // Extract company name from first position (handles both string and object formats)
    const firstPositionCompanyName = currentPosition
      ? this.getCompanyName(currentPosition.company) || currentPosition.companyName || ""
      : ""

    const currentCompanyData = data.currentCompany || data.current_company
    const currentCompany = currentCompanyData
      ? {
          name: currentCompanyData.name || firstPositionCompanyName,
          company_id: currentCompanyData.companyId || currentCompanyData.company_id || "",
          title: currentCompanyData.title || currentPosition?.title || "",
          location:
            currentCompanyData.location ||
            currentPosition?.locationName ||
            currentPosition?.location ||
            "",
        }
      : {
          name: firstPositionCompanyName,
          company_id: currentPosition?.companyId || "",
          title: currentPosition?.title || "",
          location: currentPosition?.locationName || currentPosition?.location || "",
        }

    const transformedExperience = positions.map((pos) => {
      // Extract dates from timePeriod if available, fallback to string dates
      const startDate = pos.timePeriod?.startDate
        ? this.formatTimePeriodDate(pos.timePeriod.startDate)
        : pos.startDate || ""
      const endDate = pos.timePeriod?.endDate
        ? this.formatTimePeriodDate(pos.timePeriod.endDate)
        : pos.endDate || (pos.timePeriod && !pos.timePeriod.endDate ? "Present" : "")

      // Extract company name (handles both string and object formats)
      const companyName = this.getCompanyName(pos.company) || pos.companyName || ""
      const companyUrl = this.getCompanyUrl(pos.company) || pos.companyUrl || ""
      const companyLogo = this.getCompanyLogo(pos.company) || pos.companyLogoUrl || null

      return {
        title: pos.title || "",
        location: pos.locationName || pos.location || "",
        description: pos.description || null,
        description_html: null,
        start_date: startDate,
        end_date: endDate,
        company: companyName,
        company_id: pos.companyId || "",
        url: companyUrl,
        company_logo_url: companyLogo,
        duration: pos.duration,
      }
    })

    const transformedEducation = educations.map((edu) => ({
      title: edu.schoolName || edu.school || "",
      degree: edu.degree || edu.degreeName || "",
      field: edu.fieldOfStudy || edu.field || "",
      url: edu.schoolUrl || "",
      description: edu.description || "",
      description_html: "",
      institute_logo_url: edu.schoolLogoUrl || "",
    }))

    const transformedLanguages = (data.languages || []).map((lang) => ({
      title: lang.name || lang.title || "",
      subtitle: lang.proficiency || lang.subtitle || "",
    }))

    const transformedProjects = (data.projects || []).map((proj) => ({
      title: proj.title,
      start_date: proj.startDate,
      end_date: proj.endDate,
      description: proj.description,
    }))

    const rawOrganizations = data.organizations || []
    const transformedOrganizations = rawOrganizations.map((org) => ({
      title: org.title || "",
      membership_type: org.membershipType || org.membership_type || "",
      start_date: org.startDate || org.start_date || "",
      end_date: org.endDate || org.end_date || "",
      description: org.description || "",
      membership_number: org.membershipNumber || org.membership_number || null,
    }))

    const rawActivities = data.activity || data.activities || []
    const transformedActivity = rawActivities.map((act) => ({
      interaction: act.interaction || "",
      link: act.link || "",
      title: act.title || "",
      img: act.img || "",
      id: act.id || "",
    }))

    const rawBioLinks = data.bioLinks || data.bio_links || []
    const transformedBioLinks = rawBioLinks.map((link) => ({
      title: link.title || "",
      link: link.link || link.url || "",
    }))

    return {
      id: data.profileId || data.linkedinId || "",
      name: fullName,
      city: data.city || "",
      country_code: data.countryCode || data.country_code || "",
      position: data.headline || data.tagline || currentPosition?.title || "",
      about: data.about || data.summary || "",
      current_company: currentCompany,
      experience: transformedExperience,
      url: data.url || data.profileUrl || inputUrl,
      educations_details: educations
        .map((e) => `${e.degree || e.degreeName || ""} at ${e.schoolName || e.school || ""}`)
        .join(", "),
      education: transformedEducation,
      recommendations_count: data.recommendationsCount || data.recommendations_count || 0,
      avatar: data.profilePicture || data.profilePictureUrl || data.avatar || data.img || "",
      languages: transformedLanguages,
      recommendations: data.recommendations || [],
      followers: data.followersCount || data.followers || 0,
      connections: data.connectionsCount || data.connections || 0,
      current_company_company_id: currentCompany.company_id,
      current_company_name: currentCompany.name,
      projects: transformedProjects,
      organizations: transformedOrganizations,
      location: data.location || data.locationName || data.geoLocationName || "",
      input_url: inputUrl,
      linkedin_id: data.linkedinId || data.publicIdentifier || "",
      activity: transformedActivity,
      linkedin_num_id: data.linkedinNumId || "",
      banner_image:
        data.backgroundImage ||
        data.backgroundImageUrl ||
        data.bannerImage ||
        data.banner_image ||
        "",
      honors_and_awards: data.honorsAndAwards || data.honors_and_awards || null,
      similar_profiles: data.similarProfiles || data.similar_profiles || [],
      default_avatar: data.defaultAvatar || data.default_avatar || false,
      memorialized_account: data.memorializedAccount || data.memorialized_account || false,
      bio_links: transformedBioLinks,
      first_name: firstName,
      last_name: lastName,
      timestamp: new Date().toISOString(),
      input: {
        url: inputUrl,
      },
      skills: this.extractSkills(data.skills),
    }
  }
}
