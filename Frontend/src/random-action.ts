"use server"

import { db } from "@/db"
import { db as db2 } from "@/lib/firebase/firebase"
import { templatesTable, charactersTable, articlesTable } from "@/db/schema"
import { collection, getDocs } from "firebase/firestore"
import { eq, sql } from "drizzle-orm"

export async function randomAction() {
  //   // get all items in the templates collection
  //   const templates = collection(db2, "templates")
  //   const templatesSnapshot = await getDocs(templates)

  //   for (const doc of templatesSnapshot.docs) {
  //     const data = doc.data()
  //     const characterData = data.Character.Data

  //     // First, insert the character
  //     const characterInsert = await db
  //       .insert(charactersTable)
  //       .values({
  //         adjectives: characterData.Adjectives,
  //         bio: characterData.Bio,
  //         knowledge: characterData.Knowledge,
  //         lore: characterData.Lore,
  //         generalStyle: characterData.Style.All,
  //         chatStyle: characterData.Style.Chat,
  //         postStyle: characterData.Style.Post,
  //         topics: characterData.Topics,
  //         postExamples: characterData.PostExamples,
  //         plugins: characterData.Plugins,
  //         systemPrompt: characterData.System,
  //       })
  //       .returning({ id: charactersTable.id })

  //     const characterId = characterInsert[0].id

  //     // Then, insert the template
  //     await db.insert(templatesTable).values({
  //       name: characterData.Name,
  //       character: characterId,
  //       description: characterData.Bio[0], // Using first bio entry as description
  //       type: "character", // You might want to adjust this
  //       isHot: data.HotTemplate || false,
  //       category: data.Category,
  //       createdAt: new Date(data.CreatedAt),
  //       updatedAt: new Date(data.UpdatedAt),
  //     })
  //   }

  // await db.execute(sql`
  //   UPDATE templates
  //   SET name = INITCAP(REPLACE(name, '_', ' '))
  // `)

  // Create an array of 50,000 article objects
  try {
    const batchSize = 2000
    const totalBatches = 25

    for (let batchNum = 0; batchNum < totalBatches; batchNum++) {
      // Create 1000 articles for this batch
      const articles = Array.from({ length: batchSize }, (_, i) => {
        const articleNum = batchNum * batchSize + i
        // Generate JSX content with 5,000 lines
        const jsxContent = Array.from({ length: 5_000 }, () => {
          return `<p>This is test text to stress test our database lookup speed.</p>`
        }).join("\n")

        return {
          title: `Test Article ${articleNum}`,
          content: jsxContent,
        }
      })

      console.log(`Inserting batch ${batchNum + 1} of ${totalBatches}`)
      await db.insert(articlesTable).values(articles)

      // Help garbage collection by removing reference to batch
      articles.length = 0
    }

    console.log("Seeding completed successfully!")
  } catch (error) {
    console.error("Error seeding database:", error)
  }

  return { success: true, message: "Migration completed" }
}
