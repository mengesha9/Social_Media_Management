"use server"

import { db } from "@/db"
import { templatesTable, charactersTable } from "@/db/schema"
import { sql } from "drizzle-orm"
import fs from 'fs'
import path from 'path'

export async function randomAction() {
    const characterDirPath = path.join(process.cwd(), 'src', 'charsForDB')
    
    // Read all character files from the directory
    const files = fs.readdirSync(characterDirPath)
        .filter(file => file.endsWith('.character.json'))

    for (const file of files) {
        const filePath = path.join(characterDirPath, file)
        const characterFile = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
        const characterData = characterFile.Character.Data

        try {
            // Insert the character
            const characterInsert = await db
                .insert(charactersTable)
                .values({
                    adjectives: characterData.Adjectives,
                    bio: characterData.Bio,
                    knowledge: characterData.Knowledge,
                    lore: characterData.Lore,
                    generalStyle: characterData.Style.All,
                    chatStyle: characterData.Style.Chat,
                    postStyle: characterData.Style.Post,
                    topics: characterData.Topics,
                    postExamples: characterData.PostExamples,
                    plugins: characterData.Plugins,
                    systemPrompt: characterData.System,
                })
                .returning({ id: charactersTable.id })

            const characterId = characterInsert[0].id

            // Insert the template
            await db.insert(templatesTable).values({
                name: characterData.Name,
                character: characterId,
                description: characterData.Bio[0],
                type: "X",
                isHot: characterFile.HotTemplate || false,
                category: characterFile.Category.charAt(0).toUpperCase() + characterFile.Category.slice(1),
                createdAt: new Date(characterFile.CreatedAt),
                updatedAt: new Date(characterFile.UpdatedAt),
            })

            console.log(`Successfully processed ${file}`)
        } catch (error) {
            console.error(`Error processing ${file}:`, error)
            // Continue with next file even if one fails
            continue
        }
    }

    await db.execute(sql`
        UPDATE templates
        SET name = INITCAP(REPLACE(name, '_', ' '))
    `)

    // Create an array of 50,000 article objects
    // try {
    //   const batchSize = 2000
    //   const totalBatches = 25

    //   for (let batchNum = 0; batchNum < totalBatches; batchNum++) {
    //     // Create 1000 articles for this batch
    //     const articles = Array.from({ length: batchSize }, (_, i) => {
    //       const articleNum = batchNum * batchSize + i
    //       // Generate JSX content with 5,000 lines
    //       const jsxContent = Array.from({ length: 5_000 }, () => {
    //         return `<p>This is test text to stress test our database lookup speed.</p>`
    //       }).join("\n")

    //       return {
    //         title: `Test Article ${articleNum}`,
    //         content: jsxContent,
    //       }
    //     })

    //     console.log(`Inserting batch ${batchNum + 1} of ${totalBatches}`)
    //     await db.insert(articlesTable).values(articles)

    //     // Help garbage collection by removing reference to batch
    //     articles.length = 0
    //   }

    //   console.log("Seeding completed successfully!")
    // } catch (error) {
    //   console.error("Error seeding database:", error)
    // }

    // return { success: true, message: "Migration completed" }
}
