import {
  BusinessFile,
  GenerationStepData,
  MessageExample,
  ScrapingStepData,
} from "@squib/db"
import createClient from "../../../utils/createClient"
import updateDbProgress from "../utils/updateDbProgress"
import { UserInfoWithOnboarding } from "../../../types"
import officeparser from "officeparser"
import logger from "@squib/logger"
import pdfParse from "pdf-parse"
import extractInfoFromFiles from "./extractInfoFromFiles"

const formatFileName = (fileName: string) => {
  const [baseName, extension] = fileName.split(".")
  if (baseName.length > 15) {
    return `${baseName.substring(0, 15)}....${extension}`
  }
  return `${baseName}.${extension}`
}

export type ParsedFiles = {
  topics: {
    summary: string
    topics: string[]
  }[]
  style: {
    summary: string
    style: {
      all: string[]
      chat: string[]
      post: string[]
    }
  }[]
  knowledge: {
    summary: string
    knowledge: string[]
  }[]
  bio: {
    summary: string
    bio: string[]
  }[]
  lore: {
    summary: string
    lore: string[]
  }[]
  adjectives: {
    summary: string
    adjectives: string[]
  }[]
  system: {
    summary: string
    characteristics: string[]
  }[]
  postExamples: {
    summary: string
    examples: string[]
  }[]
  messageExamples: {
    summary: string
    examples: MessageExample[][]
  }[]
}

const emptyParsedFileReturn = {
  topics: [],
  style: [],
  knowledge: [],
  bio: [],
  lore: [],
  adjectives: [],
  system: [],
  postExamples: [],
  messageExamples: [],
}

export type GenerationStepDataWithArrayErrors = GenerationStepData & {
  parseFiles: {
    data: ScrapingStepData & { error: string[] }[]
    totalProgress: number
    isSkipping: boolean
  }
}

export default async function parseFiles(
  files: BusinessFile[],
  progressObject: GenerationStepDataWithArrayErrors,
  user: UserInfoWithOnboarding
) {
  if (progressObject.parseFiles.isSkipping) {
    return emptyParsedFileReturn
  }

  const supabase = createClient()

  progressObject.parseFiles.data[0].progress = 0.08
  await updateDbProgress(progressObject, user.onboarding.id)

  // if download takes more than 15 seconds, update to simulate progress
  const timeout = setTimeout(async () => {
    progressObject.parseFiles.data[0].progress = 0.46
    await updateDbProgress(progressObject, user.onboarding.id)
  }, 15000)

  // Create an array of promises for parallel execution
  const downloadPromises = files.map(async (file) => {
    try {
      const { data, error } = await supabase.storage
        .from("onboarding-research-files")
        .download(file.path)

      if (error) {
        logger.error(`Error downloading file ${file.path}: ${error}`)
        progressObject.parseFiles.data[0].error.push(
          `Failed to download ${formatFileName(file.name)}`
        )
        return null // Return null for failed downloads
      }

      return {
        data,
        name: file.name,
      }
    } catch (error) {
      logger.error(`Unexpected error downloading file ${file.path}:`, error)
      progressObject.parseFiles.data[0].error.push(
        `Failed to download ${formatFileName(file.name)}`
      )
      return null
    }
  })

  // Execute all downloads in parallel
  const results = await Promise.all(downloadPromises)
  clearTimeout(timeout)
  // remove failed files
  const downloadedFiles = results.filter((result) => result !== null)
  progressObject.parseFiles.data[0].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  const parsedPromises = downloadedFiles.map(async (file) => {
    try {
      const extension = file.name.split(".").pop()
      if (extension === "pdf") {
        const arrayBuffer = await file.data.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const data = await pdfParse(buffer)
        return data.text
      } else if (extension === "docx") {
        const arrayBuffer = await file.data.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const data = await officeparser.parseOfficeAsync(buffer)
        return data
      } else if (extension === "txt") {
        const data = await file.data.text()
        return data
      } else {
        logger.error(`Unsupported file type: ${extension}`)
        progressObject.parseFiles.data[1].error.push(
          `Unsupported file type: ${extension}`
        )
        return null
      }
    } catch (error) {
      logger.error(`Unexpected error parsing file ${file.name}:`, error)
      progressObject.parseFiles.data[1].error.push(
        `Failed to parse ${formatFileName(file.name)}`
      )
      return null
    }
  })

  const parsedResults = await Promise.all(parsedPromises)
  const parsedFiles = parsedResults.filter((result) => result !== null)

  progressObject.parseFiles.data[0].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  // NOW WE NEED TO EXTRACT INFO FROM THE FILES
  const extractedInfo = await extractInfoFromFiles(
    parsedFiles,
    user.onboarding.name,
    progressObject,
    user
  )

  return extractedInfo as ParsedFiles
}
