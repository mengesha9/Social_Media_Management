import { UserInfoWithOnboarding } from "../../../types"
import updateDbProgress from "../utils/updateDbProgress"
import { GenerationStepDataWithArrayErrors } from "./parseFiles"
import extractAdjectives from "./properties/extractAdjectives"
import extractBio from "./properties/extractBio"
import extractKnowledge from "./properties/extractKnowledge"
import extractLore from "./properties/extractLore"
import extractMessageExamples from "./properties/extractMessageExamples"
import extractPostExamples from "./properties/extractPostExamples"
import extractStyleRelevantInfo from "./properties/extractStyle"
import extractSystem from "./properties/extractSystem"
import extractTopics from "./properties/extractTopics"

export default async function extractInfoFromFiles(
  files: string[],
  userName: string,
  progressObject: GenerationStepDataWithArrayErrors,
  user: UserInfoWithOnboarding
) {
  progressObject.parseFiles.data[1].progress = 0.76
  await updateDbProgress(progressObject, user.onboarding.id)
  const topics = await extractTopicsFromFiles(files, userName)
  progressObject.parseFiles.data[1].progress = 1
  progressObject.parseFiles.data[2].progress = 0.04
  await updateDbProgress(progressObject, user.onboarding.id)
  const style = await extractStyleFromFiles(files, userName)
  const knowledge = await extractKnowledgeFromFiles(files, userName)
  const bio = await extractBioFromFiles(files, userName)
  progressObject.parseFiles.data[2].progress = 0.64
  await updateDbProgress(progressObject, user.onboarding.id)
  const lore = await extractLoreFromFiles(files, userName)
  const adjectives = await extractAdjectivesFromFiles(files, userName)
  progressObject.parseFiles.data[2].progress = 1
  progressObject.parseFiles.data[3].progress = 0.08
  await updateDbProgress(progressObject, user.onboarding.id)
  const system = await extractSystemFromFiles(files, userName)
  const postExamples = await extractPostExamplesFromFiles(files, userName)
  const messageExamples = await extractMessageExamplesFromFiles(files, userName)
  progressObject.parseFiles.data[3].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)
  return {
    topics,
    style,
    knowledge,
    bio,
    lore,
    adjectives,
    system,
    postExamples,
    messageExamples,
  }
}

async function extractStyleFromFiles(files: string[], userName: string) {
  const styleResult = []
  for (const fileContent of files) {
    const styleInfo = await extractStyleRelevantInfo(fileContent, userName)
    styleResult.push(styleInfo)
  }
  const style = styleResult.filter((result) => {
    if (
      result.style.all.length === 0 &&
      result.style.chat.length === 0 &&
      result.style.post.length === 0
    ) {
      return false
    }

    return true
  })
  return style
}

async function extractKnowledgeFromFiles(files: string[], userName: string) {
  const promiseResult = []
  for (const fileContent of files) {
    const knowledgeInfo = await extractKnowledge(fileContent, userName)
    promiseResult.push(knowledgeInfo)
  }
  const result = promiseResult.filter((res) => {
    if (res.knowledge.length === 0) {
      return false
    }

    return true
  })
  return result
}

async function extractMessageExamplesFromFiles(
  files: string[],
  userName: string
) {
  const promiseResult = []
  for (const fileContent of files) {
    const messageExamplesInfo = await extractMessageExamples(
      fileContent,
      userName
    )
    promiseResult.push(messageExamplesInfo)
  }
  const result = promiseResult.filter((res) => {
    if (res.examples.length === 0) {
      return false
    }

    return true
  })
  return result
}

async function extractPostExamplesFromFiles(files: string[], userName: string) {
  const promiseResult = []
  for (const fileContent of files) {
    const postExamplesInfo = await extractPostExamples(fileContent, userName)
    promiseResult.push(postExamplesInfo)
  }
  const result = promiseResult.filter((res) => {
    if (res.examples.length === 0) {
      return false
    }

    return true
  })
  return result
}

async function extractSystemFromFiles(files: string[], userName: string) {
  const promiseResult = []
  for (const fileContent of files) {
    const systemInfo = await extractSystem(fileContent, userName)
    promiseResult.push(systemInfo)
  }
  const result = promiseResult.filter((res) => {
    if (res.characteristics.length === 0) {
      return false
    }

    return true
  })
  return result
}

async function extractAdjectivesFromFiles(files: string[], userName: string) {
  const promiseResult = []
  for (const fileContent of files) {
    const adjectivesInfo = await extractAdjectives(fileContent, userName)
    promiseResult.push(adjectivesInfo)
  }
  const result = promiseResult.filter((res) => {
    if (res.adjectives.length === 0) {
      return false
    }

    return true
  })
  return result
}

async function extractLoreFromFiles(files: string[], userName: string) {
  const promiseResult = []
  for (const fileContent of files) {
    const loreInfo = await extractLore(fileContent, userName)
    promiseResult.push(loreInfo)
  }
  const result = promiseResult.filter((res) => {
    if (res.lore.length === 0) {
      return false
    }

    return true
  })
  return result
}

async function extractBioFromFiles(files: string[], userName: string) {
  const promiseResult = []
  for (const fileContent of files) {
    const bioInfo = await extractBio(fileContent, userName)
    promiseResult.push(bioInfo)
  }
  const result = promiseResult.filter((res) => {
    if (res.bio.length === 0) {
      return false
    }

    return true
  })
  return result
}

async function extractTopicsFromFiles(files: string[], userName: string) {
  const promiseResult = []
  for (const fileContent of files) {
    const topicsInfo = await extractTopics(fileContent, userName)
    promiseResult.push(topicsInfo)
  }
  const result = promiseResult.filter((res) => {
    if (res.topics.length === 0) {
      return false
    }

    return true
  })
  return result
}
