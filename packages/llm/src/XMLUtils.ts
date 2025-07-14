import z from "zod"
import { XMLParser } from "fast-xml-parser"

export function zodToXML(schema: z.ZodTypeAny): string {
  function generateXMLStructure(
    schema: z.ZodTypeAny,
    elementName: string = "root",
    indent: number = 0,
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

        // Generate multiple items within the parent container
        const item1 = generateXMLStructure(itemSchema, itemName, indent + 1)
        const item2 = generateXMLStructure(itemSchema, itemName, indent + 1)

        return [
          `${spaces}<!-- Array field: ${elementName} (use multiple <${itemName}> elements) -->`,
          `${spaces}<${elementName}>`,
          item1,
          item2,
          `${spaces}</${elementName}>`,
        ].join("\n")

      case "ZodObject":
        const shape = schema._def.shape()
        const children: string[] = []

        for (const [key, fieldSchema] of Object.entries(shape)) {
          children.push(generateXMLStructure(fieldSchema as z.ZodTypeAny, key, indent + 1))
        }

        return [`${spaces}<${elementName}>`, ...children, `${spaces}</${elementName}>`].join("\n")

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
    parseAttributeValue: false,
    trimValues: true,
    parseTagValue: false,
    isArray: (name, jpath, isLeafNode, isAttribute) => {
      // Force array parsing for elements that end with "_item" or are repeated elements
      return name.endsWith("_item") || name === "root_item"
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
          // Direct array handling
          if (Array.isArray(objValue)) {
            if (objKey.endsWith("_item")) {
              const fieldName = objKey.replace("_item", "")
              processed[fieldName] = processValue(objValue, fieldName)
            } else {
              processed[objKey] = processValue(objValue, objKey)
            }
          } else if (typeof objValue === "object" && objValue !== null) {
            // Check if this object contains only array items
            const subKeys = Object.keys(objValue)
            if (subKeys.length === 1 && subKeys[0].endsWith("_item")) {
              // This is an array container, extract the array
              const arrayKey = subKeys[0]
              const arrayValue = objValue[arrayKey as keyof typeof objValue]
              const extractedArray = Array.isArray(arrayValue) ? arrayValue : [arrayValue]
              processed[objKey] = processValue(extractedArray, objKey)
            } else {
              // Check if the objValue itself represents an array-like structure
              // Look for keys that match array patterns
              const processedSubObject: Record<string, any> = {}
              let hasArrayFields = false

              for (const [subKey, subValue] of Object.entries(objValue)) {
                if (Array.isArray(subValue)) {
                  hasArrayFields = true
                  if (subKey.endsWith("_item")) {
                    const fieldName = subKey.replace("_item", "")
                    processedSubObject[fieldName] = processValue(subValue, fieldName)
                  } else {
                    processedSubObject[subKey] = processValue(subValue, subKey)
                  }
                } else {
                  processedSubObject[subKey] = processValue(subValue, subKey)
                }
              }

              processed[objKey] = hasArrayFields
                ? processedSubObject
                : processValue(objValue, objKey)
            }
          } else {
            processed[objKey] = processValue(objValue, objKey)
          }
        }

        return processed
      }

      return value
    }

    // Get the root element
    const rootKeys = Object.keys(parsedXML)
    if (rootKeys.length === 1) {
      const rootKey = rootKeys[0]
      const rootValue = parsedXML[rootKey]

      // Handle special cases for root-level structures
      if (rootKey === "root" && typeof rootValue === "object" && rootValue !== null) {
        // Check if root contains root_item array (conversation examples)
        if (rootValue.root_item && Array.isArray(rootValue.root_item)) {
          // Process each root_item as a conversation (array of messages)
          return rootValue.root_item.map((conversation: any) => {
            if (conversation.root_item_item && Array.isArray(conversation.root_item_item)) {
              return processValue(conversation.root_item_item)
            }
            return processValue(conversation)
          })
        }

        // Process the root object and flatten any array containers
        const processedRoot = processValue(rootValue)

        // If the processed root contains only array fields, flatten it
        const rootProcessedKeys = Object.keys(processedRoot)
        if (rootProcessedKeys.length === 1) {
          const singleKey = rootProcessedKeys[0]
          const singleValue = processedRoot[singleKey]
          if (Array.isArray(singleValue)) {
            return singleValue
          }
        }

        return processedRoot
      }
    }

    // Standard processing for non-root-level arrays
    const rootKey = Object.keys(parsedXML)[0]
    const rootValue = parsedXML[rootKey]

    return processValue(rootValue)
  } catch (error) {
    throw new Error(`Failed to parse XML: ${error}`)
  }
}
