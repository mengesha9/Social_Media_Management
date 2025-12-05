import { FormField, FormItem, FormLabel } from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"
import { researchVoiceAndToneSchema } from "@/schemas/onboarding/research-schemas"
import { UseFormReturn } from "react-hook-form"
import z from "zod"
import { getPlatformConfig } from "../../configuration/platform-config"
import PlatformFieldWrapper from "../../configuration/platform-field-wrapper"
import { useResearch } from "../research-provider"

const PersonalitySliders = ({
  form,
}: {
  form: UseFormReturn<z.infer<typeof researchVoiceAndToneSchema>>
}) => {
  const { handleInputChange, platform } = useResearch()
  const config = getPlatformConfig(platform)

  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <FormField
          control={form.control}
          name="humorScale"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center justify-between gap-2">
                <span>No humor</span>
                <span>Comedian</span>
              </FormLabel>
              <Slider
                min={0}
                max={100}
                step={5}
                previewValues={true}
                value={[field.value ?? 50]}
                onValueChange={(value) => {
                  field.onChange(value[0])
                }}
                onBlur={() => {
                  handleInputChange(field.value ?? 50, "humorScale")
                }}
              />
            </FormItem>
          )}
        />
        <PlatformFieldWrapper fieldName="sarcasmScale" stepName="voice">
          <FormField
            control={form.control}
            name="sarcasmScale"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center justify-between gap-2">
                  <span>No sarcasm</span>
                  <span>Sarcastic</span>
                </FormLabel>
                <Slider
                  min={0}
                  max={100}
                  step={5}
                  previewValues={true}
<<<<<<< HEAD
                  value={[field.value ?? 50]}
=======
                  value={[field.value ?? 0]}
>>>>>>> origin/preview-deployment
                  onValueChange={(value) => {
                    field.onChange(value[0])
                  }}
                  onBlur={() => {
<<<<<<< HEAD
                    handleInputChange(field.value ?? 50, "sarcasmScale")
=======
                    handleInputChange(field.value ?? 0, "sarcasmScale")
>>>>>>> origin/preview-deployment
                  }}
                />
              </FormItem>
            )}
          />
        </PlatformFieldWrapper>
        <FormField
          control={form.control}
          name="imaginationScale"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center justify-between gap-2">
                <span>Factual</span>
                <span>Creative</span>
              </FormLabel>
              <Slider
                min={0}
                max={100}
                previewValues={true}
                step={5}
<<<<<<< HEAD
                value={[field.value ?? 50]}
=======
                value={[field.value ?? 0]}
>>>>>>> origin/preview-deployment
                onValueChange={(value) => {
                  field.onChange(value[0])
                }}
                onBlur={() => {
<<<<<<< HEAD
                  handleInputChange(field.value ?? 50, "imaginationScale")
=======
                  handleInputChange(field.value ?? 0, "imaginationScale")
>>>>>>> origin/preview-deployment
                }}
              />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="optimismScale"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center justify-between gap-2">
                <span>Cynical</span>
                <span>Optimistic</span>
              </FormLabel>
              <Slider
                min={0}
                max={100}
                step={5}
                previewValues={true}
                value={[field.value ?? 50]}
                onValueChange={(value) => {
                  field.onChange(value[0])
                }}
                onBlur={() => {
<<<<<<< HEAD
                  handleInputChange(field.value ?? 50, "optimismScale")
=======
                  handleInputChange(field.value ?? 0, "optimismScale")
>>>>>>> origin/preview-deployment
                }}
              />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="empathyScale"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center justify-between gap-2">
                <span>Objective</span>
                <span>Empathetic</span>
              </FormLabel>
              <Slider
                min={0}
                max={100}
                step={5}
                previewValues={true}
                value={[field.value ?? 50]}
                onValueChange={(value) => {
                  field.onChange(value[0])
                }}
                onBlur={() => {
<<<<<<< HEAD
                  handleInputChange(field.value ?? 50, "empathyScale")
=======
                  handleInputChange(field.value ?? 0, "empathyScale")
>>>>>>> origin/preview-deployment
                }}
              />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="humilityScale"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center justify-between gap-2">
                <span>Arrogant</span>
                <span>Humble</span>
              </FormLabel>
              <Slider
                min={0}
                max={100}
                step={5}
                previewValues={true}
                value={[field.value ?? 50]}
                onValueChange={(value) => {
                  field.onChange(value[0])
                }}
                onBlur={() => {
<<<<<<< HEAD
                  handleInputChange(field.value ?? 50, "humilityScale")
=======
                  handleInputChange(field.value ?? 0, "humilityScale")
>>>>>>> origin/preview-deployment
                }}
              />
            </FormItem>
          )}
        />
      </div>
    </>
  )
}

export default PersonalitySliders
