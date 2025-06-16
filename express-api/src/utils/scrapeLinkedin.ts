import axios from "axios"

export async function submitLinkedInScrape(linkedinUrl: string) {
  if (!linkedinUrl) {
    return { data: null, error: "LinkedIn URL is required" }
  }

  console.log(`Submitting LinkedIn scrape request for: ${linkedinUrl}`)

  // Try different profile endpoints that might exist
  const profileEndpoints = [
    "https://linkedin-data-scraper-api2.p.rapidapi.com/profile/url",
    "https://linkedin-data-scraper-api2.p.rapidapi.com/people/profile",
    "https://linkedin-data-scraper-api2.p.rapidapi.com/person/profile",
    "https://linkedin-data-scraper-api2.p.rapidapi.com/profile/discover",
    "https://linkedin-data-scraper-api2.p.rapidapi.com/people/discover/url",
  ]

  for (const endpoint of profileEndpoints) {
    const options = {
      method: "POST",
      url: endpoint,
      headers: {
        "x-rapidapi-key": "a7132bf501msh30f1dbfdf1bbbfep196a9bjsn5e49546130bd",
        "x-rapidapi-host": "linkedin-data-scraper-api2.p.rapidapi.com",
        "Content-Type": "application/json",
      },
      data: {
        url: linkedinUrl,
      },
    }

    try {
      console.log(`Trying endpoint: ${endpoint}`)
      const response = await axios.request(options)
      console.log("LinkedIn scrape SUCCESS! Response:", response.data)
      return { data: response.data, error: null }
    } catch (error: any) {
      console.log(`Endpoint ${endpoint} failed:`, {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
      })

      // If we get a 404, try the next endpoint
      if (error.response?.status === 404) {
        continue
      }

      // For other errors, return immediately as the endpoint exists but has other issues
      return {
        data: null,
        error: {
          message: "Failed to submit LinkedIn scraping request",
          details: error.response?.data || error.message,
          statusCode: error.response?.status,
        },
      }
    }
  }

  // If all endpoints returned 404
  return {
    data: null,
    error: {
      message: "Failed to submit LinkedIn scraping request",
      details:
        "No valid profile endpoint found. Available endpoints might use different paths.",
      statusCode: 404,
    },
  }
}

export default async function scrapeLinkedin(linkedinUrl: string) {
  console.log(`Attempting to scrape LinkedIn URL: ${linkedinUrl}`)

  // Try to submit scraping request
  const submitResult = await submitLinkedInScrape(linkedinUrl)

  if (submitResult.error) {
    console.log("Submit failed, returning error...")
    return {
      data: null,
      error: submitResult.error,
    }
  }

  // If we got a snapshot_id, we need to poll for results
  if (submitResult.data?.snapshot_id) {
    console.log(`Got snapshot_id: ${submitResult.data.snapshot_id}`)
    return {
      data: {
        snapshot_id: submitResult.data.snapshot_id,
        message: submitResult.data.message,
        status: "processing",
        note: "Use the snapshot_id to poll for results via /analytics/linkedin/snapshot/:snapshot_id",
      },
      error: null,
    }
  }

  // If we got immediate data, return it
  return submitResult
}
