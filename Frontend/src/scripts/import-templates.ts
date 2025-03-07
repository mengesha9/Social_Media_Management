import { db } from "@/db"
import { charactersTable } from "@/db/schema/character/character-schema"
import { templatesTable } from "@/db/schema/template/template-schema"
import fs from "fs"
import path from "path"

async function importTemplates() {
  const charsDir = path.join(process.cwd(), "src", "charsForDB")
  const files = fs
    .readdirSync(charsDir)
    .filter((file) => file.endsWith(".character.json"))

  for (const file of files) {
    try {
      const filePath = path.join(charsDir, file)
      const content = fs.readFileSync(filePath, "utf-8")
      const characterData = JSON.parse(content)

      const characterInsert = {
        id: characterData.AgentID,
        adjectives: characterData.Character.Data.Adjectives,
        bio: characterData.Character.Data.Bio,
        knowledge: characterData.Character.Data.Knowledge,
        lore: characterData.Character.Data.Lore,
        generalStyle: characterData.Character.Data.Style.All,
        chatStyle: characterData.Character.Data.Style.Chat,
        postStyle: characterData.Character.Data.Style.Post,
        topics: characterData.Character.Data.Topics,
        postExamples: characterData.Character.Data.PostExamples,
        plugins: characterData.Character.Data.Plugins,
        systemPrompt: characterData.Character.Data.System,
      }

      const templateInsert = {
        id: characterData.AgentID,
        name: characterData.Character.Data.Name.split("_")
          .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" "),
        character: characterData.AgentID,
        description: characterData.Character.Data.Bio[0], // Using first bio entry as description
        type: "X", // Using X client as type
        isHot: characterData.HotTemplate,
        category:
          characterData.Category.charAt(0).toUpperCase() +
          characterData.Category.slice(1),
      }

      await db.transaction(async (tx) => {
        await tx.insert(charactersTable).values(characterInsert)
        await tx.insert(templatesTable).values(templateInsert)
      })

      console.log(`Successfully imported ${file}`)
    } catch (error) {
      console.error(`Error importing ${file}:`, error)
    }
  }

  console.log("Import completed")
}

importTemplates().catch(console.error)
