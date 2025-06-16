import fs from "fs"
import path from "path"
import matter from "gray-matter"
import { remark } from "remark"
import html from "remark-html"

const docsDirectory = path.join(process.cwd(), "docs", "documentation")

export interface DocMetadata {
  title: string
  description?: string
  order?: number
  category?: string
}

export interface Doc {
  slug: string
  title: string
  description?: string
  order?: number
  category?: string
  content: string
  htmlContent: string
}

export function getAllDocSlugs(): string[] {
  try {
    const fileNames = fs.readdirSync(docsDirectory)
    return fileNames
      .filter((name) => name.endsWith(".md"))
      .map((name) => name.replace(/\.md$/, ""))
  } catch (error) {
    console.error("Error reading docs directory:", error)
    return []
  }
}

export async function getDocBySlug(slug: string): Promise<Doc | null> {
  try {
    const fullPath = path.join(docsDirectory, `${slug}.md`)
    const fileContents = fs.readFileSync(fullPath, "utf8")
    const matterResult = matter(fileContents)

    // Extract title from content if not in frontmatter
    let title = matterResult.data.title as string
    let content = matterResult.content

    if (!title) {
      const titleMatch = matterResult.content.match(/^#\s+(.+)$/m)
      if (titleMatch) {
        title = titleMatch[1]
        // Remove the first h1 heading from content to prevent duplication
        content = matterResult.content.replace(/^#\s+.+$/m, "").trim()
      } else {
        title = slug
          .replace(/-/g, " ")
          .replace(
            /\w\S*/g,
            (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
          )
      }
    }

    // Process markdown to HTML
    const processedContent = await remark().use(html).process(content)
    const htmlContent = processedContent.toString()

    return {
      slug,
      title,
      description: matterResult.data.description as string,
      order: matterResult.data.order as number,
      category: matterResult.data.category as string,
      content,
      htmlContent,
    }
  } catch (error) {
    console.error(`Error reading doc ${slug}:`, error)
    return null
  }
}

export async function getAllDocs(): Promise<Doc[]> {
  const slugs = getAllDocSlugs()
  const docs = await Promise.all(slugs.map((slug) => getDocBySlug(slug)))

  return docs
    .filter((doc): doc is Doc => doc !== null)
    .sort((a, b) => {
      // Sort by order if available, then by title
      if (a.order !== undefined && b.order !== undefined) {
        return a.order - b.order
      }
      if (a.order !== undefined) return -1
      if (b.order !== undefined) return 1
      return a.title.localeCompare(b.title)
    })
}

export function getDocNavigation(currentSlug?: string) {
  const slugs = getAllDocSlugs()
  return slugs.map((slug) => ({
    slug,
    href: `/docs/${slug}`,
    title: slug
      .replace(/-/g, " ")
      .replace(
        /\w\S*/g,
        (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
      ),
    active: currentSlug === slug,
  }))
}
