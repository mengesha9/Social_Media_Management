import { XMLParser } from "fast-xml-parser"
import z from "zod"

// Extract array field paths from Zod schema
function extractArrayPaths(schema: z.ZodTypeAny, path: string = ""): Set<string> {
  const arrayPaths = new Set<string>()

  function traverse(schema: z.ZodTypeAny, currentPath: string) {
    const zodType = schema._def.typeName

    switch (zodType) {
      case "ZodArray":
        arrayPaths.add(currentPath)
        break

      case "ZodObject":
        const shape = schema._def.shape()
        for (const [key, fieldSchema] of Object.entries(shape)) {
          const fieldPath = currentPath ? `${currentPath}.${key}` : key
          traverse(fieldSchema as z.ZodTypeAny, fieldPath)
        }
        break

      case "ZodOptional":
      case "ZodNullable":
        traverse(schema._def.innerType, currentPath)
        break

      case "ZodUnion":
        // Check first option for array patterns
        if (schema._def.options && schema._def.options.length > 0) {
          traverse(schema._def.options[0], currentPath)
        }
        break

      case "ZodEffects":
        traverse(schema._def.schema, currentPath)
        break
    }
  }

  traverse(schema, path)
  return arrayPaths
}

export function zodToXML(schema: z.ZodTypeAny, options?: { excludeFields?: string[] }): string {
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

      case "ZodRecord":
        return `${spaces}<${elementName}>{"key": "value", "another_key": "another_value"}</${elementName}>`

      case "ZodArray":
        const itemSchema = schema._def.type
        // Always use "item" for consistency
        const itemName = "item"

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
          // Skip excluded fields
          if (options?.excludeFields?.includes(key)) {
            continue
          }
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
        return (
          `${spaces}<!-- Union type, showing first option -->\n` +
          generateXMLStructure(schema._def.options[0], elementName, indent)
        )

      case "ZodEffects":
        return generateXMLStructure(schema._def.schema, elementName, indent)
      case "ZodDefault":
        // Handle default values by using the inner type
        return (
          `${spaces}<!-- ${elementName} has default value -->\n` +
          generateXMLStructure(schema._def.innerType, elementName, indent)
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
  - For arrays, use multiple <item> elements within the array container
  - For JSON objects in fields like 'conditions', use proper JSON format: {"key": "value"}
  - For numeric fields like consistency and confidence, use decimal values between 0 and 1 (e.g., 0.85 for 85%)
  - For priority values, use integers between 1 and 10
  - Do not include any text outside the XML structure`
}

export function XMLTextToJSON(xmlText: string, zodSchema?: z.ZodTypeAny): any {
  // Remove any text before the first < and after the last >
  const cleanXML = xmlText.trim()
  const startIndex = cleanXML.indexOf("<")
  const endIndex = cleanXML.lastIndexOf(">")

  if (startIndex === -1 || endIndex === -1) {
    throw new Error("No valid XML found in the text")
  }

  const xmlContent = cleanXML.substring(startIndex, endIndex + 1)

  // Extract array paths from schema if provided
  const arrayPaths = zodSchema ? extractArrayPaths(zodSchema) : new Set<string>()

  // Check if the root schema itself is an array
  const isRootArray = zodSchema?._def.typeName === "ZodArray"

  // Function to get expected type at a given path
  function getExpectedTypeAtPath(schema: z.ZodTypeAny, targetPath: string): string | null {
    if (!schema) return null

    function traverse(currentSchema: z.ZodTypeAny, currentPath: string): string | null {
      // Clean up the path for comparison (remove array indices)
      const cleanCurrentPath = currentPath.replace(/\[\d+\]/g, "").replace(/\[item\]/g, "")
      const cleanTargetPath = targetPath.replace(/\[\d+\]/g, "").replace(/\[item\]/g, "")

      if (cleanCurrentPath === cleanTargetPath) {
        return currentSchema._def.typeName
      }

      if (currentSchema._def.typeName === "ZodObject") {
        const shape = currentSchema._def.shape()
        for (const [key, fieldSchema] of Object.entries(shape)) {
          const fieldPath = currentPath ? `${currentPath}.${key}` : key
          const result = traverse(fieldSchema as z.ZodTypeAny, fieldPath)
          if (result) return result
        }
      }

      if (currentSchema._def.typeName === "ZodArray") {
        const itemSchema = currentSchema._def.type
        // Handle array element access like [0].confidence
        const arrayIndexMatch = targetPath.match(/^\[\d+\]\.(.+)$/)
        if (arrayIndexMatch) {
          const remainingPath = arrayIndexMatch[1]
          return traverse(itemSchema, remainingPath)
        }
        // Handle nested paths that go through this array (like classifications[0].isReal)
        if (targetPath.includes(currentPath) && currentPath !== "") {
          const remainingPath = targetPath.replace(currentPath, "").replace(/^\./, "")
          if (remainingPath) {
            // Check if remaining path starts with array index (e.g., "[0].isReal")
            const arrayIndexInRemainingPath = remainingPath.match(/^\[\d+\]\.(.+)$/)
            if (arrayIndexInRemainingPath) {
              const fieldPath = arrayIndexInRemainingPath[1]
              return traverse(itemSchema, fieldPath)
            }
            return traverse(itemSchema, remainingPath)
          }
        }
        // If we're at the root and it's an array, check the item schema
        if (currentPath === "" && targetPath !== "") {
          return traverse(itemSchema, targetPath)
        }
      }

      if (
        currentSchema._def.typeName === "ZodOptional" ||
        currentSchema._def.typeName === "ZodNullable"
      ) {
        return traverse(currentSchema._def.innerType, currentPath)
      }

      return null
    }

    return traverse(schema, "")
  }

  // Function to check if a schema at a given path is an array of arrays
  function isNestedArrayAtPath(schema: z.ZodTypeAny, targetPath: string): boolean {
    function traverse(currentSchema: z.ZodTypeAny, currentPath: string): boolean {
      if (currentPath === targetPath) {
        return (
          currentSchema._def.typeName === "ZodArray" &&
          currentSchema._def.type?._def.typeName === "ZodArray"
        )
      }

      if (currentSchema._def.typeName === "ZodObject") {
        const shape = currentSchema._def.shape()
        for (const [key, fieldSchema] of Object.entries(shape)) {
          const fieldPath = currentPath ? `${currentPath}.${key}` : key
          if (traverse(fieldSchema as z.ZodTypeAny, fieldPath)) {
            return true
          }
        }
      }

      return false
    }

    return traverse(schema, "")
  }

  // Configure the XML parser with simplified array detection
  const parser = new XMLParser({
    ignoreAttributes: true,
    parseAttributeValue: false,
    trimValues: true,
    parseTagValue: false,
    isArray: (name, jpath, isLeafNode, isAttribute) => {
      // Never treat root as array
      if (name === "root") {
        return false
      }

      // Always treat "item" as array elements
      if (name === "item") {
        return true
      }

      if (name === "items") {
        return true
      }
      return false
    },
  })

  try {
    const parsedXML = parser.parse(xmlContent)

    // Post-process to handle type conversion and array flattening
    function processValue(value: any, path: string = ""): any {
      if (typeof value === "string") {
        const trimmedValue = value.trim()

        // Get expected type from schema
        const expectedType = zodSchema ? getExpectedTypeAtPath(zodSchema, path) : null

        // Handle empty strings that should be arrays
        if (trimmedValue === "" && arrayPaths.has(path)) {
          return []
        }

        // Try to parse as number if schema expects number OR if it's a numeric string
        if (!isNaN(Number(trimmedValue)) && trimmedValue !== "") {
          if (
            expectedType === "ZodNumber" ||
            (expectedType === null && /^\d*\.?\d+$/.test(trimmedValue))
          ) {
            return Number(trimmedValue)
          }
        }

        // Parse as JSON for known object fields or if schema expects object/record type
        if (trimmedValue.startsWith("{") && trimmedValue.endsWith("}")) {
          // List of field names that should always be parsed as JSON objects
          const jsonObjectFields = [
            "conditions",
            "metadata",
            "context",
            "parameters",
            "config",
            "settings",
          ]
          const isKnownJsonField = jsonObjectFields.some((fieldName) => path.includes(fieldName))

          if (expectedType === "ZodRecord" || expectedType === "ZodObject" || isKnownJsonField) {
            try {
              return JSON.parse(trimmedValue)
            } catch (e) {
              // If JSON parsing fails, keep as string
              return trimmedValue
            }
          }
          // If schema expects string, keep as string even if it looks like JSON
          return trimmedValue
        }

        // Try to parse as boolean only if schema expects boolean OR if it's a clear boolean value
        if (
          expectedType === "ZodBoolean" ||
          trimmedValue.toLowerCase() === "true" ||
          trimmedValue.toLowerCase() === "false"
        ) {
          if (trimmedValue.toLowerCase() === "true") return true
          if (trimmedValue.toLowerCase() === "false") return false
        }

        // Try to parse as date (ISO format) only if schema expects date
        if (
          expectedType === "ZodDate" &&
          trimmedValue.includes("T") &&
          trimmedValue.includes("Z")
        ) {
          const date = new Date(trimmedValue)
          if (!isNaN(date.getTime())) {
            return trimmedValue
          }
        }

        return trimmedValue
      }

      if (Array.isArray(value)) {
        return value.map((item, index) => processValue(item, `[${index}]`))
      }

      if (typeof value === "object" && value !== null) {
        const processed: Record<string, any> = {}

        for (const [objKey, objValue] of Object.entries(value)) {
          const currentPath = path ? `${path}.${objKey}` : objKey

          // Handle empty objects that should be arrays
          if (
            arrayPaths.has(currentPath) &&
            typeof objValue === "object" &&
            objValue !== null &&
            !Array.isArray(objValue) &&
            Object.keys(objValue).length === 0
          ) {
            processed[objKey] = []
            continue
          }

          // Check for array flattening patterns
          if (typeof objValue === "object" && objValue !== null && !Array.isArray(objValue)) {
            const keys = Object.keys(objValue)

            // Pattern 1: Schema-based detection for known array paths
            if (arrayPaths.has(currentPath) && "item" in objValue) {
              const itemValue = (objValue as any).item
              if (Array.isArray(itemValue)) {
                let processedArray = itemValue.map((item, index) =>
                  processValue(item, `${currentPath}[${index}]`),
                )

                // Check if this should be a nested array (array of arrays)
                if (zodSchema && isNestedArrayAtPath(zodSchema, currentPath)) {
                  processedArray = processedArray.map((item: any) => {
                    if (
                      typeof item === "object" &&
                      item !== null &&
                      !Array.isArray(item) &&
                      "item" in item
                    ) {
                      return Array.isArray(item.item) ? item.item : [item.item]
                    }
                    return item
                  })
                }

                processed[objKey] = processedArray
              } else {
                processed[objKey] = [processValue(itemValue, `${currentPath}[0]`)]
              }
              continue
            }

            // Pattern 2: Heuristic detection - object with only "item" key containing array/value
            if (keys.length === 1 && keys[0] === "item") {
              const itemValue = (objValue as any).item
              if (Array.isArray(itemValue)) {
                let processedArray = itemValue.map((item, index) =>
                  processValue(item, `${currentPath}[${index}]`),
                )

                // Check if this should be a nested array (array of arrays)
                if (zodSchema && isNestedArrayAtPath(zodSchema, currentPath)) {
                  processedArray = processedArray.map((item: any) => {
                    if (
                      typeof item === "object" &&
                      item !== null &&
                      !Array.isArray(item) &&
                      "item" in item
                    ) {
                      return Array.isArray(item.item) ? item.item : [item.item]
                    }
                    return item
                  })
                }

                processed[objKey] = processedArray
              } else {
                // Single item, convert to array for consistency
                processed[objKey] = [processValue(itemValue, `${currentPath}[0]`)]
              }
              continue
            }
          }

          // Default processing for non-array patterns
          processed[objKey] = processValue(objValue, currentPath)
        }

        return processed
      }

      return value
    }

    // Get the root element and process
    const rootKeys = Object.keys(parsedXML)
    if (rootKeys.length === 1) {
      const rootKey = rootKeys[0]
      const rootValue = parsedXML[rootKey]

      if (rootKey === "root" && typeof rootValue === "object" && rootValue !== null) {
        const processed = processValue(rootValue, "")

        // Handle case where root schema is an array and parsed object contains only an array
        if (
          isRootArray &&
          typeof processed === "object" &&
          processed !== null &&
          !Array.isArray(processed)
        ) {
          const keys = Object.keys(processed)
          if (keys.length === 1 && Array.isArray(processed[keys[0]])) {
            let rootArray = processed[keys[0]]

            // Handle nested array structure (array of arrays) at root level
            if (zodSchema && zodSchema._def.type?._def.typeName === "ZodArray") {
              rootArray = rootArray.map((item: any) => {
                if (typeof item === "object" && item !== null && !Array.isArray(item)) {
                  const itemKeys = Object.keys(item)
                  if (itemKeys.length === 1 && itemKeys[0] === "item" && Array.isArray(item.item)) {
                    return item.item
                  }
                }
                return item
              })
            }

            return rootArray
          }
        }

        return processed
      }
    }

    // Fallback for non-root structures
    const rootKey = Object.keys(parsedXML)[0]
    const rootValue = parsedXML[rootKey]
    return processValue(rootValue, "")
  } catch (error) {
    throw new Error(`Failed to parse XML: ${error}`)
  }
}
