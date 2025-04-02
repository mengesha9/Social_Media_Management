import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { faqContent } from "@/types/docs"

export default function FAQContent({ data }: { data: faqContent }) {
  return (
    <Accordion type="single" collapsible>
      <AccordionItem
        value={data.question}
        className="mb-1 rounded-lg border border-gray-200 bg-white p-2 shadow-sm"
      >
        <AccordionTrigger className="px-2 hover:no-underline">
          {data.question}
        </AccordionTrigger>
        <AccordionContent className="px-2">{data.answer}</AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
