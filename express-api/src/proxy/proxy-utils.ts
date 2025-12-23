import logger from "@squib/logger"
import { TRPCContext } from "@squib/trpc"

export const AVAILABLE_PROXY_LOCATIONS = [
  // United States
  { country: "us", state: "ny", city: "new york", zip: "10001", label: "New York, NY, US" },
  {
    country: "us",
    state: "ny",
    city: "new york",
    zip: "10002",
    label: "New York, NY (Downtown), US",
  },
  { country: "us", state: "ca", city: "los angeles", zip: "90001", label: "Los Angeles, CA, US" },
  {
    country: "us",
    state: "ca",
    city: "los angeles",
    zip: "90012",
    label: "Los Angeles, CA (Downtown), US",
  },
  {
    country: "us",
    state: "ca",
    city: "san francisco",
    zip: "94102",
    label: "San Francisco, CA, US",
  },
  { country: "us", state: "ca", city: "san diego", zip: "92101", label: "San Diego, CA, US" },
  { country: "us", state: "il", city: "chicago", zip: "60601", label: "Chicago, IL, US" },
  { country: "us", state: "tx", city: "houston", zip: "77001", label: "Houston, TX, US" },
  { country: "us", state: "tx", city: "dallas", zip: "75201", label: "Dallas, TX, US" },
  { country: "us", state: "tx", city: "austin", zip: "78701", label: "Austin, TX, US" },
  { country: "us", state: "fl", city: "miami", zip: "33101", label: "Miami, FL, US" },
  { country: "us", state: "fl", city: "tampa", zip: "33601", label: "Tampa, FL, US" },
  { country: "us", state: "wa", city: "seattle", zip: "98101", label: "Seattle, WA, US" },
  { country: "us", state: "ma", city: "boston", zip: "02101", label: "Boston, MA, US" },
  { country: "us", state: "ga", city: "atlanta", zip: "30301", label: "Atlanta, GA, US" },
  { country: "us", state: "co", city: "denver", zip: "80201", label: "Denver, CO, US" },
  { country: "us", state: "az", city: "phoenix", zip: "85001", label: "Phoenix, AZ, US" },
  { country: "us", state: "pa", city: "philadelphia", zip: "19101", label: "Philadelphia, PA, US" },
  { country: "us", state: "nc", city: "charlotte", zip: "28201", label: "Charlotte, NC, US" },
  { country: "us", state: "mi", city: "detroit", zip: "48201", label: "Detroit, MI, US" },
  { country: "us", state: "or", city: "portland", zip: "97201", label: "Portland, OR, US" },
  { country: "us", state: "nv", city: "las vegas", zip: "89101", label: "Las Vegas, NV, US" },
  { country: "us", state: "tn", city: "nashville", zip: "37201", label: "Nashville, TN, US" },
  { country: "us", state: "oh", city: "columbus", zip: "43201", label: "Columbus, OH, US" },
  { country: "us", state: "in", city: "indianapolis", zip: "46201", label: "Indianapolis, IN, US" },
  { country: "us", state: "mo", city: "kansas city", zip: "64101", label: "Kansas City, MO, US" },
  { country: "us", state: "md", city: "baltimore", zip: "21201", label: "Baltimore, MD, US" },
  { country: "us", state: "wi", city: "milwaukee", zip: "53201", label: "Milwaukee, WI, US" },
  // United Kingdom
  { country: "gb", city: "london", label: "London, UK" },
  { country: "gb", city: "manchester", label: "Manchester, UK" },
  { country: "gb", city: "birmingham", label: "Birmingham, UK" },
  { country: "gb", city: "edinburgh", label: "Edinburgh, UK" },
  { country: "gb", city: "glasgow", label: "Glasgow, UK" },
  { country: "gb", city: "liverpool", label: "Liverpool, UK" },
  { country: "gb", city: "leeds", label: "Leeds, UK" },
  // Canada
  { country: "ca", state: "on", city: "toronto", label: "Toronto, ON, CA" },
  { country: "ca", state: "bc", city: "vancouver", label: "Vancouver, BC, CA" },
  { country: "ca", state: "qc", city: "montreal", label: "Montreal, QC, CA" },
  { country: "ca", state: "ab", city: "calgary", label: "Calgary, AB, CA" },
  { country: "ca", state: "on", city: "ottawa", label: "Ottawa, ON, CA" },
  // Europe - Germany
  { country: "de", city: "berlin", label: "Berlin, Germany" },
  { country: "de", city: "munich", label: "Munich, Germany" },
  { country: "de", city: "hamburg", label: "Hamburg, Germany" },
  { country: "de", city: "frankfurt", label: "Frankfurt, Germany" },
  { country: "de", city: "cologne", label: "Cologne, Germany" },
  { country: "de", city: "stuttgart", label: "Stuttgart, Germany" },
  // Europe - France
  { country: "fr", city: "paris", label: "Paris, France" },
  { country: "fr", city: "lyon", label: "Lyon, France" },
  { country: "fr", city: "marseille", label: "Marseille, France" },
  { country: "fr", city: "toulouse", label: "Toulouse, France" },
  // Europe - Spain
  { country: "es", city: "madrid", label: "Madrid, Spain" },
  { country: "es", city: "barcelona", label: "Barcelona, Spain" },
  { country: "es", city: "valencia", label: "Valencia, Spain" },
  { country: "es", city: "seville", label: "Seville, Spain" },
  // Europe - Italy
  { country: "it", city: "rome", label: "Rome, Italy" },
  { country: "it", city: "milan", label: "Milan, Italy" },
  { country: "it", city: "naples", label: "Naples, Italy" },
  { country: "it", city: "turin", label: "Turin, Italy" },
  // Europe - Netherlands
  { country: "nl", city: "amsterdam", label: "Amsterdam, Netherlands" },
  { country: "nl", city: "rotterdam", label: "Rotterdam, Netherlands" },
  { country: "nl", city: "the hague", label: "The Hague, Netherlands" },
  // Europe - Other
  { country: "se", city: "stockholm", label: "Stockholm, Sweden" },
  { country: "se", city: "gothenburg", label: "Gothenburg, Sweden" },
  { country: "ch", city: "zurich", label: "Zurich, Switzerland" },
  { country: "ch", city: "geneva", label: "Geneva, Switzerland" },
  { country: "at", city: "vienna", label: "Vienna, Austria" },
  { country: "be", city: "brussels", label: "Brussels, Belgium" },
  { country: "pl", city: "warsaw", label: "Warsaw, Poland" },
  { country: "pl", city: "krakow", label: "Krakow, Poland" },
  { country: "ie", city: "dublin", label: "Dublin, Ireland" },
  { country: "pt", city: "lisbon", label: "Lisbon, Portugal" },
  { country: "dk", city: "copenhagen", label: "Copenhagen, Denmark" },
  { country: "fi", city: "helsinki", label: "Helsinki, Finland" },
  { country: "no", city: "oslo", label: "Oslo, Norway" },
  // Asia Pacific - Australia
  { country: "au", state: "nsw", city: "sydney", label: "Sydney, NSW, AU" },
  { country: "au", state: "vic", city: "melbourne", label: "Melbourne, VIC, AU" },
  { country: "au", state: "qld", city: "brisbane", label: "Brisbane, QLD, AU" },
  { country: "au", state: "wa", city: "perth", label: "Perth, WA, AU" },
  { country: "au", state: "sa", city: "adelaide", label: "Adelaide, SA, AU" },
  // Asia Pacific - Japan
  { country: "jp", city: "tokyo", label: "Tokyo, Japan" },
  { country: "jp", city: "osaka", label: "Osaka, Japan" },
  { country: "jp", city: "kyoto", label: "Kyoto, Japan" },
  { country: "jp", city: "yokohama", label: "Yokohama, Japan" },
  // Asia Pacific - Other
  { country: "sg", city: "singapore", label: "Singapore" },
  { country: "hk", city: "hong kong", label: "Hong Kong" },
  { country: "in", state: "mh", city: "mumbai", label: "Mumbai, MH, India" },
  { country: "in", state: "dl", city: "new delhi", label: "New Delhi, DL, India" },
  { country: "in", state: "ka", city: "bangalore", label: "Bangalore, KA, India" },
  { country: "in", state: "tn", city: "chennai", label: "Chennai, TN, India" },
  { country: "in", state: "tg", city: "hyderabad", label: "Hyderabad, TG, India" },
  { country: "kr", city: "seoul", label: "Seoul, South Korea" },
  { country: "tw", city: "taipei", label: "Taipei, Taiwan" },
  { country: "th", city: "bangkok", label: "Bangkok, Thailand" },
  { country: "ph", city: "manila", label: "Manila, Philippines" },
  { country: "id", city: "jakarta", label: "Jakarta, Indonesia" },
  { country: "my", city: "kuala lumpur", label: "Kuala Lumpur, Malaysia" },
  // Middle East
  { country: "ae", city: "dubai", label: "Dubai, UAE" },
  { country: "ae", city: "abu dhabi", label: "Abu Dhabi, UAE" },
  { country: "il", city: "tel aviv", label: "Tel Aviv, Israel" },
  { country: "sa", city: "riyadh", label: "Riyadh, Saudi Arabia" },
  // Latin America
  { country: "br", state: "sp", city: "sao paulo", label: "São Paulo, SP, Brazil" },
  { country: "br", state: "rj", city: "rio de janeiro", label: "Rio de Janeiro, RJ, Brazil" },
  { country: "br", state: "mg", city: "belo horizonte", label: "Belo Horizonte, MG, Brazil" },
  { country: "mx", state: "df", city: "mexico city", label: "Mexico City, DF, Mexico" },
  { country: "mx", state: "jal", city: "guadalajara", label: "Guadalajara, JAL, Mexico" },
  { country: "ar", city: "buenos aires", label: "Buenos Aires, Argentina" },
  { country: "cl", city: "santiago", label: "Santiago, Chile" },
  { country: "co", city: "bogota", label: "Bogotá, Colombia" },
  { country: "pe", city: "lima", label: "Lima, Peru" },
  // Africa
  { country: "za", city: "johannesburg", label: "Johannesburg, South Africa" },
  { country: "za", city: "cape town", label: "Cape Town, South Africa" },
  { country: "eg", city: "cairo", label: "Cairo, Egypt" },
]

export type ProxyLocation = {
  country: string
  state?: string
  city?: string
  zip?: string
  label: string
}

export async function getProxyLocations(_input: void, ctx: TRPCContext): Promise<ProxyLocation[]> {
  try {
    return [...AVAILABLE_PROXY_LOCATIONS].sort((a, b) => a.label.localeCompare(b.label))
  } catch (error) {
    logger.error("[proxy/getProxyLocations] Error:", error)
    throw new Error("Failed to fetch proxy locations")
  }
}
