import Card from "@/components/interface/card/card"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import {
  evaluationArraySchema,
  useAgentBuildForm,
} from "@/context/agent-build-provider"

import { z } from "zod"

const metadataOptions = [
  "Tone",
  "Writing Style",
  "Content Length",
  "Topic Focus",
  "Personality",
  "Engagement Style",
]

export default function Step5() {
  const {
    evaluationPosts,
    approvedPosts,
    rejectedPostsVisible,
    postFeedback,
    setPostFeedback,
    onApprovePost,
    onRejectPost,
  } = useAgentBuildForm()

  return (
    <SectionLayout
      flexDirection="column"
      gap="md"
      horizontalPadding="none"
      paddingBottom="md"
    >
      <Card className="h-full">
        <StandardHeader
          title="Evaluate Generated Posts"
          subtitle="Review and provide feedback on the generated posts to ensure they meet your requirements"
          size="xs"
        />
        <Card className="border-none">
          <div className="grid grid-cols-2 gap-6 mb-6">
            {evaluationPosts.map((post, index) => (
              <div key={index} className="relative">
                <div className="p-4 border rounded-lg bg-card">
                  <p className="font-medium mb-3">{post.content}</p>
                  <div className="text-sm text-muted-foreground space-y-1 mb-4">
                    <p>
                      <span className="font-medium">Tone:</span> {post.tone}
                    </p>
                    <p>
                      <span className="font-medium">Purpose:</span>{" "}
                      {post.purpose}
                    </p>
                    {/* TODO: If the style is too long, only show the first one or summarise - sometimes the text is way too long */}
                    <p>
                      <span className="font-medium">Style:</span>{" "}
                      {post.styleTechniques.slice(0, 2).join(", ")}
                    </p>
                  </div>
                  <div className="flex justify-start gap-2">
                    <Button
                      size="sm"
                      onClick={() => onApprovePost(index)}
                      variant={
                        approvedPosts.includes(index) ? "primary" : "outline"
                      }
                      className={
                        approvedPosts.includes(index)
                          ? "hover:bg-primary/90 transition-colors"
                          : "hover:bg-primary hover:text-primary-foreground transition-colors"
                      }
                    >
                      {approvedPosts.includes(index) ? "Approved" : "Approve"}
                    </Button>
                    <Button
                      size="sm"
                      variant={
                        rejectedPostsVisible.has(index)
                          ? "destructive"
                          : "outline"
                      }
                      onClick={() => onRejectPost(index)}
                      className={`hover:bg-destructive hover:text-destructive-foreground transition-colors ${
                        approvedPosts.includes(index) ? "opacity-50" : ""
                      }`}
                    >
                      Reject
                    </Button>
                  </div>
                  {rejectedPostsVisible.has(index) && (
                    <div className="mt-4 space-y-4 border-t pt-4">
                      <div>
                        <h3 className="text-sm font-medium mb-2">
                          What changes would you like?
                          <span className="text-red-500">*</span>
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {metadataOptions.map((option) => (
                            <button
                              key={option}
                              onClick={() => {
                                const currentFeedback = postFeedback[index] || {
                                  metadata: [],
                                  feedback: "",
                                }
                                const newMetadata =
                                  currentFeedback.metadata.includes(option)
                                    ? currentFeedback.metadata.filter(
                                        (item) => item !== option
                                      )
                                    : [...currentFeedback.metadata, option]
                                setPostFeedback({
                                  ...postFeedback,
                                  [index]: {
                                    ...currentFeedback,
                                    metadata: newMetadata,
                                  },
                                })
                              }}
                              className={`px-2 py-1 rounded-md text-xs transition-colors hover:bg-primary/20 ${
                                postFeedback[index]?.metadata.includes(option)
                                  ? "bg-primary/90 text-primary-foreground"
                                  : "bg-secondary/80 text-secondary-foreground hover:bg-secondary/80"
                              }`}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h3 className="text-sm font-medium mb-2">
                          How can we improve?
                          <span className="text-red-500">*</span>
                        </h3>
                        <textarea
                          value={postFeedback[index]?.feedback || ""}
                          onChange={(e) => {
                            const currentFeedback = postFeedback[index] || {
                              metadata: [],
                              feedback: "",
                            }
                            setPostFeedback({
                              ...postFeedback,
                              [index]: {
                                ...currentFeedback,
                                feedback: e.target.value,
                              },
                            })
                          }}
                          className="w-full h-24 p-2 text-sm rounded-md border bg-background"
                          placeholder="Please provide specific feedback..."
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </Card>
    </SectionLayout>
  )
}
