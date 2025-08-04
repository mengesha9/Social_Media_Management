"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"

const stateCountries = ["us", "au", "ca", "in", "mx", "br"]

export default async function getLocationDataFromIP(ip: string, timezone: string) {
  try {
    const ipApiKey = getPrivateEnv("IPAPI_KEY")
    if (!ipApiKey) {
      throw new Error("IPAPI_KEY is not set")
    }
    
    // Retry logic for rate limiting
    let geoRes: Response | null = null
    let retries = 3
    let delay = 1000 // Start with 1 second delay
    
    while (retries > 0) {
      geoRes = await fetch(`https://api.ipapi.com/api/${ip}?access_key=${ipApiKey}&output=json`)
      
      if (geoRes.ok) {
        break
      }
      
      if (geoRes.status === 429 && retries > 1) {
        // Rate limited, wait and retry
        console.warn(`IP geolocation rate limited, retrying in ${delay}ms...`)
        await new Promise(resolve => setTimeout(resolve, delay))
        delay *= 2 // Exponential backoff
        retries--
      } else {
        throw new Error(`IP geolocation failed: ${geoRes.statusText}`)
      }
    }
    
    if (!geoRes || !geoRes.ok) {
      throw new Error("IP geolocation failed after retries")
    }

    const geoData = await geoRes.json()
    const countryCode = geoData.country_code

    const returnCountry = geoData.country_code.toLowerCase()
    let returnCity: string | undefined = undefined
    let returnZip: string | undefined = undefined
    let returnState: string | undefined = undefined

    if (returnCountry === "us") {
      returnZip = geoData.zip
    }

    const brightDataCity = await getBrightDataCity(countryCode, geoData.city.toLowerCase())
    if (brightDataCity) {
      returnCity = brightDataCity
    }

    if (stateCountries.includes(countryCode.toLowerCase()) && geoData.region_code) {
      returnState = geoData.region_code.toLowerCase()
    }

    const locationData = {
      timezone: timezone,
      country: returnCountry,
      region: returnState,
      city: returnCity,
      zip: returnZip,
    }
    
    return locationData
  } catch (error) {
    console.error("IP geolocation failed", error)
    // Return default US location when geolocation fails
    // This ensures users can still sign up even if IP lookup fails
    return { 
      timezone: timezone || "America/New_York", 
      country: "us", 
      region: "", 
      city: "", 
      zip: "" 
    }
  }
}

const getBrightDataCity = async (countryCode: string, targetCity: string) => {
  try {
    const brightDataBearer = getPrivateEnv("BRIGHTDATA_BEARER")
    if (!brightDataBearer) {
      throw new Error("BRIGHTDATA_BEARER is not set")
    }
    const brightDataOptions = {
      method: "GET",
      headers: { Authorization: `Bearer ${brightDataBearer}` },
    }
    const brightDataResponse = await fetch(
      `https://api.brightdata.com/cities?country=${countryCode}`,
      brightDataOptions,
    )
    if (!brightDataResponse.ok) {
      throw new Error(`BrightData API failed: ${brightDataResponse.statusText}`)
    }
    const brightDataData = await brightDataResponse.json()
    const targetCityData = brightDataData.find(
      (city: any) => city.name.toLowerCase() === targetCity,
    )
    if (!targetCityData) {
      throw new Error(`Didn't find city in brightdata: ${targetCity}`)
    } else {
      return targetCityData.name.toLowerCase()
    }
  } catch (error) {
    console.error("BrightData API failed: ", error)
    return undefined
  }
}
