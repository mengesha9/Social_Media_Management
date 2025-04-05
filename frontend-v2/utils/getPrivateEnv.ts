import "server-only"

export function getPrivateEnv(key: string) {
  const value = process.env[key]
  if (!value) {
    return null
  }
  return value
}
