import { getPrivateEnv } from "@/utils/getPrivateEnv"

const EXPRESS_API_URL_VALUE = getPrivateEnv("EXPRESS_API_URL")
const EXPRESS_SECRET_VALUE = getPrivateEnv("EXPRESS_SECRET")

if (!EXPRESS_API_URL_VALUE || !EXPRESS_SECRET_VALUE) {
  throw new Error("EXPRESS_API_URL or EXPRESS_SECRET is not configured")
}

const EXPRESS_API_URL = EXPRESS_API_URL_VALUE
const EXPRESS_SECRET = EXPRESS_SECRET_VALUE

export async function callExpress(path: string, init?: RequestInit) {
  return fetch(`${EXPRESS_API_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      "X-Express-Secret": EXPRESS_SECRET,
    },
    cache: "no-store",
  })
}

