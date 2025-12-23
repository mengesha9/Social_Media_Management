export function convertLinkedInUrnToUrl(urn: string | null | undefined): string | null {
  if (!urn || typeof urn !== "string") {
    return null
  }

  if (urn.startsWith("http://") || urn.startsWith("https://")) {
    return urn
  }

  if (urn.startsWith("urn:li:digitalmediaAsset:")) {
    return null
  }

  return null
}
