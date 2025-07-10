export interface ProxyPool {
  name: string
  region: string
  endpoint: string
  countries: string[]
  states?: string[]
}

export const PROXY_POOLS: ProxyPool[] = [
  {
    name: "us-west",
    region: "US West",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_us_west:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_us_west@brd.superproxy.io:22225",
    countries: ["US"],
    states: [
      "CA",
      "OR",
      "WA",
      "NV",
      "AZ",
      "UT",
      "ID",
      "MT",
      "WY",
      "CO",
      "NM",
      "AK",
      "HI",
    ],
  },
  {
    name: "us-central",
    region: "US Central",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_us_central:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_us_central@brd.superproxy.io:22225",
    countries: ["US"],
    states: [
      "TX",
      "OK",
      "KS",
      "NE",
      "ND",
      "SD",
      "MN",
      "IA",
      "MO",
      "AR",
      "LA",
      "WI",
      "IL",
      "IN",
      "MI",
      "OH",
      "KY",
      "TN",
      "MS",
      "AL",
    ],
  },
  {
    name: "us-east",
    region: "US East",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_us_east:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_us_east@brd.superproxy.io:22225",
    countries: ["US"],
    states: [
      "NY",
      "NJ",
      "PA",
      "DE",
      "MD",
      "VA",
      "WV",
      "NC",
      "SC",
      "GA",
      "FL",
      "CT",
      "RI",
      "MA",
      "VT",
      "NH",
      "ME",
      "DC",
    ],
  },
  {
    name: "canada",
    region: "Canada",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_canada:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_canada@brd.superproxy.io:22225",
    countries: ["CA"],
  },
  {
    name: "uk",
    region: "United Kingdom",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_uk:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_uk@brd.superproxy.io:22225",
    countries: ["GB", "UK"],
  },
  {
    name: "eu-west",
    region: "EU West",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_eu_west:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_eu_west@brd.superproxy.io:22225",
    countries: ["FR", "ES", "PT", "IE", "NL", "BE", "LU"],
  },
  {
    name: "eu-central",
    region: "EU Central",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_eu_central:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_eu_central@brd.superproxy.io:22225",
    countries: ["DE", "AT", "CH", "PL", "CZ", "SK", "HU", "SI", "HR"],
  },
  {
    name: "eu-north",
    region: "EU North",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_eu_north:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_eu_north@brd.superproxy.io:22225",
    countries: ["SE", "NO", "DK", "FI", "IS"],
  },
  {
    name: "au-nz",
    region: "Australia/New Zealand",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_au_nz:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_au_nz@brd.superproxy.io:22225",
    countries: ["AU", "NZ"],
  },
  {
    name: "global",
    region: "Global",
    endpoint:
      "brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_global:brd-customer-hl_<CUSTOMER_ID>-zone-residential_proxy_global@brd.superproxy.io:22225",
    countries: ["*"], // Fallback for any other countries
  },
]

export function assignProxyPool(country?: string, region?: string): string {
  if (!country) {
    return "global"
  }

  const countryCode = country.toUpperCase()

  // Handle US states specifically
  if (countryCode === "US" && region) {
    const stateCode = region.toUpperCase()

    const westStates = [
      "CA",
      "OR",
      "WA",
      "NV",
      "AZ",
      "UT",
      "ID",
      "MT",
      "WY",
      "CO",
      "NM",
      "AK",
      "HI",
    ]
    const eastStates = [
      "NY",
      "NJ",
      "PA",
      "DE",
      "MD",
      "VA",
      "WV",
      "NC",
      "SC",
      "GA",
      "FL",
      "CT",
      "RI",
      "MA",
      "VT",
      "NH",
      "ME",
      "DC",
    ]

    if (westStates.includes(stateCode)) {
      return "us-west"
    } else if (eastStates.includes(stateCode)) {
      return "us-east"
    } else {
      return "us-central" // Central/other states
    }
  }

  // Find matching pool by country
  for (const pool of PROXY_POOLS) {
    if (pool.countries.includes(countryCode)) {
      return pool.name
    }
  }

  // Fallback to global
  return "global"
}

export function getProxyConfig(poolName: string): ProxyPool | null {
  const pool = PROXY_POOLS.find((p) => p.name === poolName)
  if (!pool) {
    return null
  }

  // Replace placeholder with actual customer ID from environment
  const customerId = process.env.BRIGHTDATA_CUSTOMER_ID
  if (!customerId) {
    throw new Error("BRIGHTDATA_CUSTOMER_ID environment variable is required")
  }

  return {
    ...pool,
    endpoint: pool.endpoint.replace(/<CUSTOMER_ID>/g, customerId),
  }
}

export function createProxyAgent(proxyConfig: ProxyPool): string {
  // Extract host and port from endpoint
  const [auth, hostPort] = proxyConfig.endpoint.split("@")
  const [username, password] = auth.split(":")
  const [host, port] = hostPort.split(":")

  return `http://${username}:${password}@${host}:${port}`
}
