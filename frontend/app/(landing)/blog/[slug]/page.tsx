import { getBlogPost } from "@/fetches/blog/blog-fetches"
import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"
import { TableOfContents } from "@/app/(landing)/blog/[slug]/table-of-contents"
import "@/styles/blog.css"

type BlogPostPageProps = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params
  const { data: post } = await getBlogPost(slug)

  if (!post) {
    return {
      title: "Post Not Found",
    }
  }

  return {
    title: post.metaTitle || post.title,
    description: post.metaDescription || post.excerpt || `Read ${post.title} on Squib Blog`,
    keywords: post.keywords,
    alternates: {
      canonical: `https://www.heysquib.com/blog/${slug}`,
    },
    openGraph: {
      title: post.metaTitle || post.title,
      description: post.metaDescription || post.excerpt || `Read ${post.title} on Squib Blog`,
      type: "article",
      url: `https://www.heysquib.com/blog/${slug}`,
      images: post.featuredImage
        ? [
            {
              url: post.featuredImage,
              alt: post.featuredImageAlt || post.title,
            },
          ]
        : undefined,
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt?.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: post.metaTitle || post.title,
      description: post.metaDescription || post.excerpt || `Read ${post.title} on Squib Blog`,
      images: post.featuredImage ? [post.featuredImage] : undefined,
    },
  }
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params
  
  if (!slug || slug.trim() === "") {
    notFound()
  }
  
  const { data: post, error } = await getBlogPost(slug)

  if (error || !post) {
    notFound()
  }

  // Function to process HTML content - add IDs to headings and apply styling classes
  const processHtmlContent = (htmlContent: string): string => {
    let processed = htmlContent

    // Add IDs to headings for table of contents
    processed = processed.replace(
      /<(h[1-6])([^>]*)>(.*?)<\/\1>/gi,
      (match, tag, attrs, content) => {
        // Extract text content for ID generation
        const textContent = content.replace(/<[^>]*>/g, "").trim()

        // Create URL-friendly ID
        const id = textContent
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")

        // Check if ID already exists in attributes
        if (attrs.includes("id=")) {
          return match // Keep existing ID
        }

        // Add styling classes for headings
        const headingClasses = {
          h1: "text-foreground font-bold text-3xl mb-6 mt-8 scroll-mt-8",
          h2: "text-foreground font-bold text-2xl mb-4 mt-6 scroll-mt-8",
          h3: "text-foreground font-bold text-xl mb-3 mt-5 scroll-mt-8",
          h4: "text-foreground font-bold text-lg mb-2 mt-4 scroll-mt-8",
          h5: "text-foreground font-bold text-base mb-2 mt-3 scroll-mt-8",
          h6: "text-foreground font-bold text-sm mb-2 mt-3 scroll-mt-8",
        }

        const className = headingClasses[tag as keyof typeof headingClasses]
        const classAttr = attrs.includes("class=") ? attrs : `${attrs} class="${className}"`

        return `<${tag}${classAttr} id="${id}">${content}</${tag}>`
      },
    )

    // Style paragraphs
    processed = processed.replace(/<p([^>]*)>/gi, (match, attrs) => {
      const className = "text-foreground leading-relaxed mb-4"
      const classAttr = attrs.includes("class=") ? attrs : `${attrs} class="${className}"`
      return `<p${classAttr}>`
    })

    // Style unordered lists
    processed = processed.replace(/<ul([^>]*)>/gi, (match, attrs) => {
      const className = "list-disc list-inside my-4 space-y-2"
      const classAttr = attrs.includes("class=") ? attrs : `${attrs} class="${className}"`
      return `<ul${classAttr}>`
    })

    // Style ordered lists
    processed = processed.replace(/<ol([^>]*)>/gi, (match, attrs) => {
      const className = "list-decimal list-inside my-4 space-y-2"
      const classAttr = attrs.includes("class=") ? attrs : `${attrs} class="${className}"`
      return `<ol${classAttr}>`
    })

    // Style links
    processed = processed.replace(/<a([^>]*)>/gi, (match, attrs) => {
      const className = "text-[#9153C5] hover:text-[#9153C5]/80 underline"
      const classAttr = attrs.includes("class=") ? attrs : `${attrs} class="${className}"`

      // Add target="_blank" for external links
      if (attrs.includes('href="http') && !attrs.includes("target=")) {
        return `<a${classAttr} target="_blank" rel="noopener noreferrer">`
      }
      return `<a${classAttr}>`
    })

    // Style blockquotes
    processed = processed.replace(/<blockquote([^>]*)>/gi, (match, attrs) => {
      const className = "border-l-4 border-[#9153C5] pl-4 my-6 italic text-muted-foreground"
      const classAttr = attrs.includes("class=") ? attrs : `${attrs} class="${className}"`
      return `<blockquote${classAttr}>`
    })

    // Style code elements (inline)
    processed = processed.replace(/<code(?![^>]*class=)([^>]*)>/gi, (match, attrs) => {
      // Check if it's not inside a pre tag (this is a simplified check)
      const className = "bg-[#9153C5]/10 text-[#9153C5] px-1 py-0.5 rounded text-sm font-mono"
      return `<code${attrs} class="${className}">`
    })

    // Style pre tags
    processed = processed.replace(/<pre([^>]*)>/gi, (match, attrs) => {
      const className = "my-4 rounded-lg overflow-x-auto bg-gray-100 dark:bg-gray-800 p-4"
      const classAttr = attrs.includes("class=") ? attrs : `${attrs} class="${className}"`
      return `<pre${classAttr}>`
    })

    // Style code inside pre tags
    processed = processed.replace(/<pre([^>]*)><code([^>]*)>/gi, (match, preAttrs, codeAttrs) => {
      const preClassName = "my-4 rounded-lg overflow-x-auto bg-gray-100 dark:bg-gray-800 p-4"
      const codeClassName = "text-sm font-mono block"

      const preClassAttr = preAttrs.includes("class=")
        ? preAttrs
        : `${preAttrs} class="${preClassName}"`
      const codeClassAttr = codeAttrs.includes("class=")
        ? codeAttrs
        : `${codeAttrs} class="${codeClassName}"`

      return `<pre${preClassAttr}><code${codeClassAttr}>`
    })

    // Style images
    processed = processed.replace(/<img([^>]*)>/gi, (match, attrs) => {
      const className = "w-full max-w-full h-auto rounded-lg my-6 mx-auto"
      const classAttr = attrs.includes("class=") ? attrs : `${attrs} class="${className}"`
      return `<img${classAttr}>`
    })

    return processed
  }

  // Process the content
  const processedContent = processHtmlContent(post.content)

  // Schema.org JSON-LD for SEO
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription || post.excerpt,
    image: post.featuredImage,
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt?.toISOString(),
    author: {
      "@type": "Person",
      name: "Squib Team",
    },
    publisher: {
      "@type": "Organization",
      name: "Squib Labs",
      logo: {
        "@type": "ImageObject",
        url: "https://heysquib.com/logo.png", //TODO: update with actual logo URL
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://heysquib.com/blog/${post.slug}`,
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="bg-background min-h-screen">
        <div className="mx-auto max-w-7xl px-4 py-8 pt-16">
          {/* Main Layout Container */}
          <div className="mx-auto flex max-w-7xl gap-12">
            {/* Left Column - Header, Image, and Article Content */}
            <div className="max-w-4xl flex-1">
              {/* Header Section */}
              <Link
                href="/blog"
                className="text-muted-foreground hover:text-muted-less mb-4 inline-flex items-center lg:mb-8"
              >
                <ArrowRightIcon className="mr-2 h-4 w-4 rotate-180" />
                Back to Blogs
              </Link>
              <header className="mb-12">
                {post.category && (
                  <span className="mb-4 inline-block rounded-full bg-[#9153C5]/10 px-4 py-2 text-sm font-medium text-[#9153C5]">
                    {post.category}
                  </span>
                )}

                <h1 className="text-foreground mb-6 text-4xl leading-tight font-bold md:text-5xl">
                  {post.title}
                </h1>

                {post.excerpt && (
                  <p className="text-muted-foreground mb-6 max-w-3xl text-xl leading-relaxed">
                    {post.excerpt}
                  </p>
                )}

                <div className="text-muted-foreground flex flex-wrap items-center gap-4 text-sm">
                  <time dateTime={post.publishedAt?.toISOString()}>
                    {post.publishedAt?.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </time>

                  <span>•</span>
                  <span>5 min read</span>

                  {post.tags && (
                    <div className="flex flex-wrap gap-2">
                      {post.tags
                        .split(",")
                        .slice(0, 3)
                        .map((tag) => (
                          <span
                            key={tag}
                            className="bg-muted text-muted-foreground rounded-md border border-gray-300 px-3 py-2 text-sm transition-colors"
                          >
                            {tag.trim()}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </header>

              {/* Featured Image */}
              {post.featuredImage && (
                <div className="mb-12">
                  <div className="relative w-full">
                    <div className="hidden lg:block lg:h-100">
                      <Image
                        src={post.featuredImage}
                        alt={post.featuredImageAlt || post.title}
                        width={896}
                        height={400}
                        className="h-full w-auto max-w-full rounded-lg object-contain object-left"
                        priority
                        sizes="(max-width: 1280px) 896px, 896px"
                      />
                    </div>
                    <div className="lg:hidden">
                      <Image
                        src={post.featuredImage}
                        alt={post.featuredImageAlt || post.title}
                        width={800}
                        height={600}
                        className="h-auto w-full rounded-lg"
                        priority
                        sizes="100vw"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Article Content */}
              <main>
                <article
                  id="article-content"
                  className="blog-content prose prose-lg prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-code:text-foreground prose-li:text-foreground prose-blockquote:text-muted-foreground prose-a:text-[#9153C5] hover:prose-a:text-[#9153C5]/80 prose-img:max-w-full prose-img:h-auto prose-img:rounded-lg prose-img:my-6 max-w-none"
                >
                  <div
                    dangerouslySetInnerHTML={{ __html: processedContent }}
                    className="leading-relaxed"
                  />
                </article>

                {/* Back to Blog */}
                <div className="mt-12 pt-8 text-center">
                  <Link
                    href="/blog"
                    className="inline-flex cursor-pointer items-center rounded-lg bg-[#9153C5] px-6 py-3 text-white transition-colors hover:bg-[#9153C5]/90"
                  >
                    Read More Articles
                    <ArrowRightIcon className="ml-4 h-4 w-4" />
                  </Link>
                </div>
              </main>
            </div>

            {/* Right Column - Sticky Table of Contents */}
            <aside className="hidden w-72 flex-shrink-0 lg:block">
              <div className="sticky top-32">
                <TableOfContents content={processedContent} />
              </div>
            </aside>
          </div>
        </div>
      </div>
    </>
  )
}
