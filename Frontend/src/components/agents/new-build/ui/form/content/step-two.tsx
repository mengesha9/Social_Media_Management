"use client"

import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { HeaderInfo } from "@/hooks/agents/constants"
import { ScrapingSchema, BuildSchema } from "@/hooks/agents/types"
import { scrapingSchema } from "@/hooks/agents/zod"

import { Form, FormField } from "@/components/ui/form"
import SectionWrapper from "@/components/agents/new-build/ui/form/section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import FieldCollection from "@/components/agents/new-build/ui/form/field/field-collection"
import { Button } from "@/components/ui/button"

type StepTwoProps = {
  values: BuildSchema
  onNext: (data: ScrapingSchema) => void
  onBack: () => void
}

export default function StepTwo({ values, onNext, onBack }: StepTwoProps) {
  const form = useForm<z.infer<typeof scrapingSchema>>({
    resolver: zodResolver(scrapingSchema),
    defaultValues: {
      websites: values.websites,
      competitors: values.competitors,
    },
  })

  const onSubmit = (data: z.infer<typeof scrapingSchema>) => {
    onNext(data)
  }

  return (
    <GridSection columns={2} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.SCRAPING.title}
          subtitle={HeaderInfo.SCRAPING.subtitle}
          size="xs"
        />
        <Form {...form}>
          <SectionWrapper>
            <form className="flex flex-col gap-6">
              <FormField
                control={form.control}
                name="websites"
                render={({ field }) => (
                  <FieldCollection
                    label="Websites"
                    onChange={field.onChange}
                    values={field.value || []}
                    direction="column"
                  />
                )}
              />
              <FormField
                control={form.control}
                name="competitors"
                render={({ field }) => (
                  <FieldCollection
                    label="Competitors"
                    onChange={field.onChange}
                    values={field.value || []}
                    direction="column"
                  />
                )}
              />
            </form>
          </SectionWrapper>
        </Form>
      </SectionWrapper>
      <div className="flex flex-row justify-between">
        <Button variant="outline" onClick={onBack} size="sm" type="button">
          Back
        </Button>
        <Button onClick={form.handleSubmit(onSubmit)} size="sm" type="button">
          Begin Build
        </Button>
      </div>
    </GridSection>
  )
}
