import z from "zod"
import { XMLParser } from "fast-xml-parser"

export function zodToXML(schema: z.ZodTypeAny): string {
  function generateXMLStructure(
    schema: z.ZodTypeAny,
    elementName: string = "root",
    indent: number = 0
  ): string {
    const spaces = "  ".repeat(indent)
    const zodType = schema._def.typeName

    switch (zodType) {
      case "ZodString":
        return `${spaces}<${elementName}>example string</${elementName}>`

      case "ZodNumber":
        return `${spaces}<${elementName}>42</${elementName}>`

      case "ZodBoolean":
        return `${spaces}<${elementName}>true</${elementName}>`

      case "ZodArray":
        const itemSchema = schema._def.type
        // For arrays, we'll use the singular form of the element name
        const itemName = elementName.endsWith("s")
          ? elementName.slice(0, -1)
          : elementName + "_item"

        // Generate multiple items directly without a container
        const item1 = generateXMLStructure(itemSchema, itemName, indent)
        const item2 = generateXMLStructure(itemSchema, itemName, indent)

        return `${spaces}<!-- Array field: ${elementName} (use multiple <${itemName}> elements) -->\n${item1}\n${item2}`

      case "ZodObject":
        const shape = schema._def.shape()
        const children: string[] = []

        for (const [key, fieldSchema] of Object.entries(shape)) {
          children.push(
            generateXMLStructure(fieldSchema as z.ZodTypeAny, key, indent + 1)
          )
        }

        return [
          `${spaces}<${elementName}>`,
          ...children,
          `${spaces}</${elementName}>`,
        ].join("\n")

      case "ZodOptional":
        return (
          `${spaces}<!-- ${elementName} is optional -->\n` +
          generateXMLStructure(schema._def.innerType, elementName, indent)
        )

      case "ZodNullable":
        return (
          `${spaces}<!-- ${elementName} can be null -->\n` +
          generateXMLStructure(schema._def.innerType, elementName, indent)
        )

      case "ZodEnum":
        const enumValues = schema._def.values
        const exampleValue = enumValues[0]
        return (
          `${spaces}<${elementName}>${exampleValue}</${elementName}>\n` +
          `${spaces}<!-- Possible values: ${enumValues.join(", ")} -->`
        )

      case "ZodLiteral":
        return `${spaces}<${elementName}>${schema._def.value}</${elementName}>`

      case "ZodDate":
        return `${spaces}<${elementName}>2024-01-01T00:00:00.000Z</${elementName}>`

      case "ZodUnion":
        // Use the first type in the union
        return (
          `${spaces}<!-- Union type, showing first option -->\n` +
          generateXMLStructure(schema._def.options[0], elementName, indent)
        )

      default:
        return `${spaces}<${elementName}>unknown_${zodType}</${elementName}>`
    }
  }

  const xmlStructure = generateXMLStructure(schema)

  return `Please return your response in the following XML format:
  
  ${xmlStructure}
  
  Make sure to:
  - Use the exact element names shown above
  - Include all required fields
  - Follow the nested structure precisely
  - For arrays, repeat the singular element name (e.g., multiple <friend> elements for friends array)
  - Do not include any text outside the XML structure`
}

export function XMLTextToJSON(xmlText: string): any {
  // Remove any text before the first < and after the last >
  const cleanXML = xmlText.trim()
  const startIndex = cleanXML.indexOf("<")
  const endIndex = cleanXML.lastIndexOf(">")

  if (startIndex === -1 || endIndex === -1) {
    throw new Error("No valid XML found in the text")
  }

  const xmlContent = cleanXML.substring(startIndex, endIndex + 1)

  // Configure the XML parser
  const parser = new XMLParser({
    ignoreAttributes: true,
    // ignoreNameSpace: true,
    parseAttributeValue: false,
    trimValues: true,
    parseTagValue: false,
    isArray: (name, jpath, isLeafNode, isAttribute) => {
      return false
    },
  })

  try {
    const parsedXML = parser.parse(xmlContent)

    // Post-process to handle type conversion and array field mapping
    function processValue(value: any, key?: string): any {
      if (typeof value === "string") {
        const trimmedValue = value.trim()

        // Try to parse as number
        if (!isNaN(Number(trimmedValue)) && trimmedValue !== "") {
          return Number(trimmedValue)
        }

        // Try to parse as boolean
        if (trimmedValue.toLowerCase() === "true") return true
        if (trimmedValue.toLowerCase() === "false") return false

        // Try to parse as date (ISO format)
        if (trimmedValue.includes("T") && trimmedValue.includes("Z")) {
          const date = new Date(trimmedValue)
          if (!isNaN(date.getTime())) {
            return trimmedValue
          }
        }

        return trimmedValue
      }

      if (Array.isArray(value)) {
        return value.map((item) => processValue(item))
      }

      if (typeof value === "object" && value !== null) {
        const processed: Record<string, any> = {}

        for (const [objKey, objValue] of Object.entries(value)) {
          // Handle mapping singular XML element names to plural field names
          if (Array.isArray(objValue)) {
            // If we have an array and the key is singular, convert to plural
            const pluralKey = objKey.endsWith("s") ? objKey : objKey + "s"
            processed[pluralKey] = processValue(objValue, pluralKey)
          } else {
            processed[objKey] = processValue(objValue, objKey)
          }
        }

        return processed
      }

      return value
    }

    // The root element contains our actual data
    const rootKey = Object.keys(parsedXML)[0]
    const rootValue = parsedXML[rootKey]

    return processValue(rootValue)
  } catch (error) {
    throw new Error(`Failed to parse XML: ${error}`)
  }
}
