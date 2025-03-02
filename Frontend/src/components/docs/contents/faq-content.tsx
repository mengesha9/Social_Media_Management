import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { faqContent } from "@/lib/types/docs"

export default function FAQContent({ data }: { data: faqContent }) {
  return (
    <Accordion type="single" collapsible>
      <AccordionItem value={data.question} className="border-none">
        <AccordionTrigger>{data.question}</AccordionTrigger>
        <AccordionContent>{data.answer}</AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
