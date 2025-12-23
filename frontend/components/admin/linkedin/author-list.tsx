"use client"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { getLinkedInAuthors } from "@/fetches/linkedin/getLinkedInAuthors"
import { format } from "date-fns"
import { Search, UserIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

interface Author {
  id: string
  name: string
  title: string
  authorURL?: string
  avatar?: string | null
  experience: any[]
  education: any[]
  createdAt: Date
}

interface AuthorListProps {
  onRefresh?: number // Used to trigger refresh
}

export function AuthorList({ onRefresh }: AuthorListProps) {
  const [authors, setAuthors] = useState<Author[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null)

  const fetchAuthors = async (searchTerm?: string) => {
    try {
      setLoading(true)
      const result = await getLinkedInAuthors(searchTerm)
      if (result.error) {
        setError(result.error)
      } else {
        setAuthors(result.data as Author[])
        setError(null)
      }
    } catch (err) {
      setError("Failed to fetch authors")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAuthors()
  }, [onRefresh])

  useEffect(() => {
    if (searchTimeout) {
      clearTimeout(searchTimeout)
    }

    const timeout = setTimeout(() => {
      fetchAuthors(search || undefined)
    }, 300)

    setSearchTimeout(timeout)

    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout)
      }
    }
  }, [search])

  if (loading && authors.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Authors</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-muted-foreground">Loading authors...</div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Authors</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-destructive">{error}</div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Authors ({authors.length})</span>
        </CardTitle>
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
          <Input
            placeholder="Search authors by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </CardHeader>
      <CardContent>
        {authors.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <div className="text-muted-foreground">
              {search ? "No authors found matching your search." : "No authors found."}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {authors.map((author) => (
              <Card key={author.id} className="border-l-primary border-l-4">
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <div className="flex flex-1 items-start gap-3">
                      <div className="bg-muted flex size-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-full">
                        {author.avatar ? (
                          <img
                            src={author.avatar}
                            alt={author.name}
                            className="size-12 rounded-full object-cover"
                            onError={(e) => {
                              const target = e.currentTarget as HTMLImageElement
                              target.style.display = "none"
                              const fallback = target.nextElementSibling as HTMLElement
                              fallback.style.display = "flex"
                            }}
                          />
                        ) : null}
                        <div
                          className={`${author.avatar ? "hidden" : "flex"} bg-muted size-12 items-center justify-center rounded-full`}
                        >
                          <UserIcon className="text-muted-foreground size-6" />
                        </div>
                      </div>
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold">{author.name}</h3>
                        <p className="text-muted-foreground mb-2">{author.title}</p>
                        {author.authorURL && (
                          <div className="mb-2">
                            <Link
                              href={author.authorURL}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:text-primary/80 text-sm underline"
                            >
                              View LinkedIn Profile
                            </Link>
                          </div>
                        )}

                        <div className="mb-2 flex flex-wrap gap-2">
                          {author.experience.length > 0 && (
                            <Badge variant="secondary">
                              {author.experience.length} Experience
                              {author.experience.length !== 1 ? "s" : ""}
                            </Badge>
                          )}
                          {author.education.length > 0 && (
                            <Badge variant="outline">
                              {author.education.length} Education
                              {author.education.length !== 1 ? "s" : ""}
                            </Badge>
                          )}
                        </div>

                        {author.experience.length > 0 && (
                          <div className="text-muted-foreground text-sm">
                            Latest: {author.experience[0]?.company} - {author.experience[0]?.title}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-muted-foreground ml-4 text-right text-sm">
                      <div>Created</div>
                      <div>{format(new Date(author.createdAt), "MMM d, yyyy")}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
