import { getBlogPost } from "@/fetches/blog/blog-fetches"
import "@/styles/blog.css"
import { ArrowRightIcon } from "lucide-react"
import { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { TableOfContents } from "./table-of-contents"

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

      <div className="bg-background flex min-h-[calc(100vh-4rem)] justify-center">
        <div className="w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          {/* Main Layout Container */}
          <div className="flex gap-8 lg:gap-12">
            {/* Left Column - Header, Image, and Article Content */}
            <div className="max-w-4xl flex-1">
              {/* Header Section */}
              <Link
                href="/blog"
                className="text-muted-foreground hover:text-foreground group mb-6 inline-flex items-center gap-2 font-medium transition-colors lg:mb-10"
              >
                <ArrowRightIcon className="h-4 w-4 rotate-180 transition-transform group-hover:-translate-x-1" />
                Back to Blogs
              </Link>
              <header className="mb-12 sm:mb-16">
                {post.category && (
                  <span className="bg-primary/10 text-primary border-primary/20 mb-6 inline-block rounded-full border px-4 py-2 text-sm font-medium">
                    {post.category}
                  </span>
                )}

                <h1 className="text-foreground mb-6 text-4xl leading-tight font-bold tracking-tight sm:mb-8 sm:text-5xl lg:text-6xl">
                  {post.title}
                </h1>

                {post.excerpt && (
                  <p className="text-muted-foreground mb-8 max-w-3xl text-lg leading-relaxed sm:text-xl">
                    {post.excerpt}
                  </p>
                )}

                <div className="text-muted-foreground flex flex-wrap items-center gap-4 text-sm sm:text-base">
                  <time dateTime={post.publishedAt?.toISOString()} className="font-medium">
                    {post.publishedAt?.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </time>

                  <span className="text-border">•</span>
                  <div className="flex items-center gap-2">
                    <svg
                      className="h-4 w-4"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>5 min read</span>
                  </div>

                  {post.tags && (
                    <div className="mt-2 flex w-full flex-wrap gap-2 sm:mt-0 sm:w-auto">
                      {post.tags
                        .split(",")
                        .slice(0, 3)
                        .map((tag) => (
                          <span
                            key={tag}
                            className="bg-muted text-muted-foreground border-border hover:bg-muted-less rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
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
                <div className="mb-12 sm:mb-16">
                  <div className="relative w-full overflow-hidden rounded-xl shadow-lg">
                    <div className="hidden lg:block lg:h-100">
                      <Image
                        src={post.featuredImage}
                        alt={post.featuredImageAlt || post.title}
                        width={896}
                        height={400}
                        className="h-full w-auto max-w-full rounded-xl object-contain object-left"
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
                        className="h-auto w-full rounded-xl"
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
                  className="blog-content prose prose-lg prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-code:text-foreground prose-li:text-foreground prose-blockquote:text-muted-foreground prose-a:text-primary hover:prose-a:text-primary/80 prose-img:max-w-full prose-img:h-auto prose-img:rounded-lg prose-img:my-6 max-w-none"
                >
                  <div
                    dangerouslySetInnerHTML={{ __html: processedContent }}
                    className="leading-relaxed"
                  />
                </article>

                {/* Back to Blog */}
                <div className="border-border mt-16 border-t pt-8 text-center sm:mt-20">
                  <Link
                    href="/blog"
                    className="bg-primary hover:bg-primary/90 inline-flex cursor-pointer items-center gap-3 rounded-lg px-6 py-3 font-medium text-white transition-all will-change-transform hover:-translate-y-0.5 hover:shadow-lg sm:px-8 sm:py-4"
                  >
                    Read More Articles
                    <ArrowRightIcon className="h-5 w-5" />
                  </Link>
                </div>
              </main>
            </div>

            {/* Right Column - Sticky Table of Contents */}
            <aside className="hidden w-80 flex-shrink-0 lg:block">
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
