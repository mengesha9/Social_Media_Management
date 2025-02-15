export default function getPublicUrl() {
  return process.env.NODE_ENV === "production"
    ? "https://heysquib.com"
    : "http://localhost.com:3000"
}
