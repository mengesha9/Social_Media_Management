export function stripJsonMarkdown(input: string) {
  const startFence = "```json"
  const endFence = "```"

  if (input.startsWith(startFence)) {
    // Remove start fence and any following newline
    let content = input.slice(startFence.length)
    if (content.startsWith("\n")) {
      content = content.slice(1)
    }

    // Remove trailing fence and any preceding newline
    if (content.endsWith(endFence)) {
      content = content.slice(0, -endFence.length)
      if (content.endsWith("\n")) {
        content = content.slice(0, -1)
      }
    }

    return content
  }

  return input
}

export function stripXMLHeaderTag(input: string) {
  const startFences = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<?xml version='1.0' encoding='UTF-8'?>",
  ]

  const endFences = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<?xml version='1.0' encoding='UTF-8'?>",
  ]

  if (startFences.some((fence) => input.startsWith(fence))) {
    return input.slice(startFences[0].length)
  }

  if (endFences.some((fence) => input.endsWith(fence))) {
    return input.slice(0, -endFences[0].length)
  }

  return input
}
