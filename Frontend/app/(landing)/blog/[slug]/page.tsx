import { getBlogPost } from "@/fetches/blog/blog-fetches"
import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"
import Link from "next/link"

interface BlogPostPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params
  const { data: post } = await getBlogPost(slug)

  if (!post) {
    return {
      title: "Post Not Found",
    }
  }

  return {
    title: post.metaTitle || post.title,
    description:
      post.metaDescription ||
      post.excerpt ||
      `Read ${post.title} on Squib Blog`,
    keywords: post.keywords,
    openGraph: {
      title: post.metaTitle || post.title,
      description:
        post.metaDescription ||
        post.excerpt ||
        `Read ${post.title} on Squib Blog`,
      type: "article",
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
      description:
        post.metaDescription ||
        post.excerpt ||
        `Read ${post.title} on Squib Blog`,
      images: post.featuredImage ? [post.featuredImage] : undefined,
    },
  }
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params
  const { data: post, error } = await getBlogPost(slug)

  if (error || !post) {
    notFound()
  }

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
      name: "SquibLabs",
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

      <div className="min-h-screen bg-white">
        {/* Hero Section */}
        <div className="relative">
          {post.featuredImage ? (
            <div className="relative h-96 w-full">
              <Image
                src={post.featuredImage}
                alt={post.featuredImageAlt || post.title}
                fill
                className="object-cover"
                priority
              />
              <div className="bg-opacity-30 absolute inset-0 bg-black" />
            </div>
          ) : (
            <div className="h-96 bg-gradient-to-br from-blue-600 to-purple-700" />
          )}

          {/* Header Content */}
          <div className="absolute inset-0 flex items-end">
            <div className="container mx-auto px-4 pb-12">
              <div className="max-w-4xl">
                {post.category && (
                  <span className="mb-4 inline-block rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white">
                    {post.category}
                  </span>
                )}

                <h1 className="mb-4 text-4xl font-bold text-white md:text-5xl">
                  {post.title}
                </h1>

                {post.excerpt && (
                  <p className="mb-6 max-w-3xl text-xl text-gray-200">
                    {post.excerpt}
                  </p>
                )}

                <div className="flex items-center text-sm text-white">
                  <time dateTime={post.publishedAt?.toISOString()}>
                    {post.publishedAt?.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </time>

                  {post.tags && (
                    <>
                      <span className="mx-3">•</span>
                      <span>{post.tags.split(",").slice(0, 3).join(", ")}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="container mx-auto px-4 py-12">
          <div className="mx-auto max-w-4xl">
            {/* Navigation */}
            <nav className="mb-8">
              <Link
                href="/blog"
                className="inline-flex items-center text-blue-600 transition-colors hover:text-blue-800"
              >
                ← Back to Blog
              </Link>
            </nav>

            {/* Article Content */}
            <article className="prose prose-lg max-w-none">
              <div
                dangerouslySetInnerHTML={{ __html: post.content }}
                className="leading-relaxed text-gray-800"
                style={{
                  fontSize: "1.125rem",
                  lineHeight: "1.75",
                }}
              />
            </article>

            {/* Tags */}
            {post.tags && (
              <div className="mt-12 border-t border-gray-200 pt-8">
                <h3 className="mb-4 text-sm font-medium text-gray-500">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {post.tags.split(",").map((tag: string, index: number) => (
                    <span
                      key={index}
                      className="inline-block rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700"
                    >
                      {tag.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Back to Blog */}
            <div className="mt-12 border-t border-gray-200 pt-8 text-center">
              <Link
                href="/blog"
                className="inline-flex items-center rounded-lg bg-blue-600 px-6 py-3 text-white transition-colors hover:bg-blue-700"
              >
                Read More Articles
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
