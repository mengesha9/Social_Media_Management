"use client"

import React, { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, FileText, Database } from "lucide-react"
import { AuthorForm } from "@/components/admin/linkedin/author-form"
import { AuthorList } from "@/components/admin/linkedin/author-list"
import { PostForm } from "@/components/admin/linkedin/post-form"
import { PostList } from "@/components/admin/linkedin/post-list"

export default function LinkedInAdminPage() {
  const [activeTab, setActiveTab] = useState("posts")
  const [refreshAuthors, setRefreshAuthors] = useState(0)
  const [refreshPosts, setRefreshPosts] = useState(0)

  const handleAuthorCreated = () => {
    setRefreshAuthors((prev) => prev + 1)
    setActiveTab("posts") // Switch to posts tab after creating author
  }

  const handleCreateAuthorClick = () => {
    setActiveTab("authors")
  }

  const handlePostCreated = () => {
    setRefreshPosts((prev) => prev + 1)
  }

  return (
    <div className="container mx-auto space-y-8 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">LinkedIn Content Manager</h1>
          <p className="text-muted-foreground">
            Manage LinkedIn authors and posts for content analysis
          </p>
        </div>

        <div className="flex items-center gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Database className="text-muted-foreground h-4 w-4" />
              <span className="text-muted-foreground text-sm">Admin Panel</span>
            </div>
          </Card>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="posts" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Posts
          </TabsTrigger>
          <TabsTrigger value="authors" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Authors
          </TabsTrigger>
        </TabsList>

        <TabsContent value="posts" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <PostForm onSuccess={handlePostCreated} onCreateAuthor={handleCreateAuthorClick} />
            </div>
            <div>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Post Creation Guide
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">1. Select Author</h3>
                    <p className="text-muted-foreground text-sm">
                      Choose an existing author from the dropdown or create a new one by clicking
                      the plus button.
                    </p>
                  </div>
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">2. Set Posted Date</h3>
                    <p className="text-muted-foreground text-sm">
                      Select when this post was originally published on LinkedIn.
                    </p>
                  </div>
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">3. Add Content</h3>
                    <p className="text-muted-foreground text-sm">
                      Paste the complete LinkedIn post content. Maximum 3,000 characters.
                    </p>
                  </div>
                  <div className="border-t pt-4">
                    <p className="text-muted-foreground text-xs">
                      All fields are validated both on the client and server side for data
                      integrity.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
          
          <div>
            <PostList onRefresh={refreshPosts} />
          </div>
        </TabsContent>

        <TabsContent value="authors" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <AuthorForm onSuccess={handleAuthorCreated} />
            </div>
            <div>
              <AuthorList onRefresh={refreshAuthors} />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
