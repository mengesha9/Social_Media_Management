export const getCharacter = (name: string, type: "file" | "id"): string => {
  if (type === "file") {
    return `${name.toLowerCase().replace(/\s+/g, "-")}.json`
  } else {
    return name.toLowerCase().replace(/\s+/g, "-")
  }
}
