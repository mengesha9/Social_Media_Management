import {
  SectionContent,
  ContentBlock,
  imageContent,
  iconContent,
  videoContent,
  faqContent,
} from "@/lib/types/docs"

import HeaderContent from "@/components/docs/contents/header-content"
import ParagraphContent from "@/components/docs/contents/paragraph-content"
import ListContent from "@/components/docs/contents/list-content"
import ImageContent from "@/components/docs/contents/image-content"
import IconContent from "../contents/ui/icon-content"
import VideoContent from "../contents/video-content"
import FAQContent from "../contents/faq-content"
import PricingCardsContent from "../contents/pricing-cards-content"

type ContentSectionProps = {
  section: SectionContent
}

export default function ContentSection({ section }: ContentSectionProps) {
  return (
    <div className="flex flex-col gap-4">
      {section.sectionContent.map((content: ContentBlock, index: number) => {
        const { contentType, content: contentData } = content

        if (
          "text" in contentData &&
          (contentType === "header-1" ||
            contentType === "header-2" ||
            contentType === "header-3" ||
            contentType === "header-4" ||
            contentType === "paragraph")
        ) {
          switch (contentType) {
            case "header-1":
            case "header-2":
            case "header-3":
            case "header-4":
              return (
                <HeaderContent
                  key={index}
                  type={contentType}
                  data={contentData}
                />
              )
            case "paragraph":
              return (
                <ParagraphContent
                  key={index}
                  type={contentType}
                  data={contentData}
                />
              )
            default:
              return null
          }
        } else if ("items" in contentData && contentType === "list") {
          return <ListContent key={index} data={contentData} />
        } else if ("url" in contentData && contentType === "image") {
          return <ImageContent key={index} data={contentData as imageContent} />
        } else if ("iconName" in contentData && contentType === "icon") {
          return <IconContent key={index} data={contentData as iconContent} />
        } else if ("url" in contentData && contentType === "video") {
          return <VideoContent key={index} data={contentData as videoContent} />
        } else if ("question" in contentData && contentType === "FAQ") {
          return <FAQContent key={index} data={contentData as faqContent} />
        } else if ("cards" in contentData && contentType === "pricing-cards") {
          return <PricingCardsContent key={index} content={content} />
        }
        return null
      })}
    </div>
  )
}
