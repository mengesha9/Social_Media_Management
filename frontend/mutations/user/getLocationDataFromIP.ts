"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"

const stateCountries = ["us", "au", "ca", "in", "mx", "br"]

export default async function getLocationDataFromIP(ip: string, timezone: string) {
  try {
    const ipApiKey = getPrivateEnv("IPAPI_KEY")
    if (!ipApiKey) {
      throw new Error("IPAPI_KEY is not set")
    }
    const geoRes = await fetch(`https://api.ipapi.com/api/${ip}?access_key=${ipApiKey}&output=json`)
    if (!geoRes.ok) {
      throw new Error(`IP geolocation failed: ${geoRes.statusText}`)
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

    return {
      timezone: timezone,
      country: returnCountry,
      region: returnState,
      city: returnCity,
      zip: returnZip,
    }
  } catch (error) {
    console.error("IP geolocation failed", error)
    return { timezone: "", country: "", region: "", city: "", zip: "" }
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
      return targetCityData.name.replace(" ", "").toLowerCase()
    }
  } catch (error) {
    console.error("BrightData API failed: ", error)
    return undefined
  }
}
