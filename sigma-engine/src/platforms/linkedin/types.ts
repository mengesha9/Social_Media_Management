// types.ts

// =================================================================
// Types for Scraped LinkedIn Profile
// =================================================================

interface CurrentCompany {
  name: string
  company_id: string
  title: string
  location: string
}

interface PositionDetail {
  subtitle: string
  meta: string
  start_date: string
  end_date: string
  title: string
  description: string | null
  description_html: string | null
  location: string
}

interface Experience {
  title: string
  location: string
  description: string | null
  description_html: string | null
  start_date: string
  end_date: string
  company: string
  company_id: string
  url: string
  company_logo_url: string | null
  duration?: string
  positions?: PositionDetail[]
}

interface Education {
  title: string
  degree: string
  field: string
  url: string
  description: string
  description_html: string
  institute_logo_url: string
}

interface Language {
  subtitle: string
  title: string
}

interface Project {
  title?: string
  start_date?: string
  end_date?: string
  description?: string
}

interface Organization {
  title: string
  membership_type: string
  start_date: string
  end_date: string
  description: string
  membership_number: string | null
}

interface Activity {
  interaction: string
  link: string
  title: string
  img: string
  id: string
}

interface BioLink {
  title: string
  link: string
}

interface ProfileInput {
  url: string
}

/**
 * Represents the structure of a scraped LinkedIn user profile.
 */
export interface ScrapedLinkedInProfile {
  id: string
  name: string
  city: string
  country_code: string
  position: string
  about: string
  current_company: CurrentCompany
  experience: Experience[]
  url: string
  educations_details: string
  education: Education[]
  recommendations_count: number
  avatar: string
  languages: Language[]
  recommendations: string[]
  followers: number
  connections: number
  current_company_company_id: string
  current_company_name: string
  projects: Project[]
  organizations: Organization[]
  location: string
  input_url: string
  linkedin_id: string
  activity: Activity[]
  linkedin_num_id: string
  banner_image: string
  honors_and_awards: any | null
  similar_profiles: any[]
  default_avatar: boolean
  memorialized_account: boolean
  bio_links: BioLink[]
  first_name: string
  last_name: string
  timestamp: string
  input: ProfileInput
  skills: string[]
}

// =================================================================
// Types for Scraped LinkedIn Timeline (Feed/Posts)
// =================================================================

interface TaggedUser {
  link: string
}

interface Comment {
  use_url: string
  user_id: string
  user_name: string
  comment_date: string
  comment: string
  tagged_users: TaggedUser[] | null
  num_reactions: number
  user_title: string | null
  comment_images?: string[] | null
}

interface Repost {
  repost_url: string | null
  repost_user_id: string | null
  repost_user_name: string | null
  repost_text: string | null
  repost_hangtags: any | null
  repost_date: string | null
  repost_attachments: any | null
  repost_id: string | null
  tagged_users: any | null
  tagged_companies: any | null
  repost_user_title: string | null
}

interface TaggedCompany {
  name: string
  link: string
}

interface TaggedPerson {
  name: string
  link: string
}

interface ExternalLinkData {
  post_external_image: string
  post_external_url: string
  post_external_title: string
  post_external_description: string | null
}

interface TimelineInput {
  url: string
  num_connections: number
}

interface DiscoveryInput {
  url: string
  start_date: string
  end_date: string
}

/**
 * Represents a single post from a scraped LinkedIn timeline.
 */
export interface LinkedInPost {
  url: string | null
  id: string | null
  user_id: string | null
  use_url: string | null
  title: string | null
  headline: string | null
  post_text: string | null
  date_posted: string | null
  hashtags: string[] | null
  embedded_links: string[] | null
  images: string[] | null
  videos: string[] | null
  num_likes: number | null
  num_comments: number | null
  more_articles_by_user: any | null
  more_relevant_posts: any | null
  top_visible_comments: Comment[] | null
  user_followers: number | null
  user_posts: number | null
  user_articles: number | null
  post_type: string | null
  account_type: string | null
  post_text_html: string | null
  repost: Repost
  tagged_companies: TaggedCompany[]
  tagged_people: TaggedPerson[]
  user_title: string | null
  author_profile_pic: string | null
  num_connections: number | null
  video_duration: number | null
  external_link_data: ExternalLinkData[] | null
  video_thumbnail: string | null
  document_cover_image: string | null
  document_page_count: number | null
  timestamp: string
  input: TimelineInput
  discovery_input: DiscoveryInput
  warning?: string
  warning_code?: string
}

/**
 * Represents an array of posts from a scraped LinkedIn timeline.
 */
export type ScrapedLinkedInTimeline = LinkedInPost[]
