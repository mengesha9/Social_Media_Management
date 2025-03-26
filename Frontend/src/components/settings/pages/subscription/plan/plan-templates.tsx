import { CalendarIcon, DocumentTextIcon, PencilIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline"
import { useState } from "react"

import Separator from "@/components/interface/separator/separator"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"

// Helper function to format dates consistently
const formatDate = (date: Date): string => {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
}

interface TemplateDetails {
  id: string
  name: string
  createdAt: Date
  lastUsed?: Date
}

interface PlanTemplatesProps {
  plan: string
  templates?: {
    count: number
    limit: number
    details?: TemplateDetails[]
  }
  addTemplate?: (name: string) => Promise<void>
  removeTemplate?: (id: string) => Promise<void>
  updateTemplate?: (id: string, name: string) => Promise<void>
  getTemplateUsagePercentage: () => number
}

export default function PlanTemplates({
  plan,
  templates,
  addTemplate,
  removeTemplate,
  updateTemplate,
  getTemplateUsagePercentage
}: PlanTemplatesProps) {
  const [newTemplateName, setNewTemplateName] = useState("")
  const [isAdding, setIsAdding] = useState(false)
  const [editTemplateId, setEditTemplateId] = useState<string | null>(null)
  const [editTemplateName, setEditTemplateName] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  // Only show this component if we have template information
  if (!templates) {
    return null
  }

  const usagePercentage = getTemplateUsagePercentage()
  const isAtLimit = templates.count >= templates.limit

  const handleAddTemplate = async () => {
    if (!newTemplateName.trim() || isAtLimit || !addTemplate) return
    
    setIsLoading(true)
    try {
      await addTemplate(newTemplateName)
      setNewTemplateName("")
      setIsAdding(false)
    } catch (error) {
      console.error("Failed to add template:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleRemoveTemplate = async (id: string) => {
    if (!removeTemplate) return
    
    setIsLoading(true)
    try {
      await removeTemplate(id)
    } catch (error) {
      console.error("Failed to remove template:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const startEditTemplate = (template: TemplateDetails) => {
    setEditTemplateId(template.id)
    setEditTemplateName(template.name)
  }

  const handleUpdateTemplate = async () => {
    if (!editTemplateId || !editTemplateName.trim() || !updateTemplate) return
    
    setIsLoading(true)
    try {
      await updateTemplate(editTemplateId, editTemplateName)
      setEditTemplateId(null)
      setEditTemplateName("")
    } catch (error) {
      console.error("Failed to update template:", error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Template Management</CardTitle>
        <CardDescription>
          Your {plan === "starter" ? "Free" : plan === "basic" ? "Basic" : "Growth"} plan includes {templates.limit} template{templates.limit !== 1 ? "s" : ""}.
          {!addTemplate && !removeTemplate && !updateTemplate && (
            <span className="text-amber-600 block mt-1 text-xs">
              Template management is disabled for cancelled subscriptions
            </span>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">
              Template Usage ({templates.count}/{templates.limit})
            </span>
            <span className="text-xs font-medium">
              {usagePercentage.toFixed(0)}%
            </span>
          </div>
          <Progress value={usagePercentage} className="h-2" />
        </div>

        {isAdding ? (
          <div className="flex gap-2 items-center p-4 bg-gray-50 rounded-lg border border-gray-200">
            <Input
              placeholder="Template name"
              value={newTemplateName}
              onChange={(e) => setNewTemplateName(e.target.value)}
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsAdding(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleAddTemplate}
              disabled={!newTemplateName.trim() || isLoading}
            >
              Add
            </Button>
          </div>
        ) : (
          <div className="text-center">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setIsAdding(true)}
              disabled={isAtLimit || isLoading || !addTemplate}
            >
              <PlusIcon className="w-4 h-4 mr-2" />
              Add Template
            </Button>
            {isAtLimit && (
              <p className="text-xs text-amber-600 mt-2">
                You&apos;ve reached your template limit. Upgrade your plan for more templates.
              </p>
            )}
            {!addTemplate && (
              <p className="text-xs text-gray-500 mt-2">
                Adding templates is not available for cancelled subscriptions
              </p>
            )}
          </div>
        )}

        {templates.details && templates.details.length > 0 && (
          <>
            <Separator className="my-2" />
            <div>
              <h3 className="text-sm font-medium mb-2">Your Templates</h3>
              <div className="space-y-2">
                {templates.details.map((template) => (
                  <div key={template.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-md">
                    {editTemplateId === template.id ? (
                      <div className="flex-1 flex gap-2 items-center">
                        <Input
                          value={editTemplateName}
                          onChange={(e) => setEditTemplateName(e.target.value)}
                          disabled={isLoading}
                          className="flex-1"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditTemplateId(null)}
                          disabled={isLoading}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={handleUpdateTemplate}
                          disabled={!editTemplateName.trim() || isLoading}
                        >
                          Save
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="font-medium flex items-center">
                            <DocumentTextIcon className="w-4 h-4 text-gray-500 mr-2" />
                            {template.name}
                          </p>
                          <div className="flex text-xs text-gray-500 mt-1">
                            <span className="flex items-center mr-3">
                              <CalendarIcon className="w-3 h-3 mr-1" />
                              Created: {formatDate(template.createdAt)}
                            </span>
                            {template.lastUsed && (
                              <span className="flex items-center">
                                <CalendarIcon className="w-3 h-3 mr-1" />
                                Last used: {formatDate(template.lastUsed)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {updateTemplate && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => startEditTemplate(template)}
                              disabled={isLoading}
                            >
                              <PencilIcon className="w-4 h-4 text-gray-500" />
                            </Button>
                          )}
                          {removeTemplate && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveTemplate(template.id)}
                              disabled={isLoading || templates.count <= 1}
                              className="text-red-500 hover:text-red-700"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>
      
      <CardFooter className="border-t border-gray-100 pt-4">
        <p className="text-xs text-gray-500">
          Templates help you organize your work and improve your workflow.
          {plan === "starter" && templates.count >= templates.limit && addTemplate && (
            <span className="block mt-1 text-blue-600">
              Upgrade to Basic or Growth plan for more templates.
            </span>
          )}
        </p>
      </CardFooter>
    </Card>
  )
} 