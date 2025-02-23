import { videoContent } from "@/lib/types/docs"
import ParagraphContent from "./paragraph-content"
import VideoPlayer from "./ui/video-player"

export default async function VideoContent({ data }: { data: videoContent }) {
  return (
    <div className="hidden lg:flex flex-col gap-2 w-full p-2 border border-gray-200 rounded-md">
      <div className="flex w-full h-fit overflow-hidden rounded-lg bg-gray-100">
        <VideoPlayer url={data.url} autoPlay={data.autoPlay} />
      </div>
      <div className="flex flex-col items-center my-2">
        <ParagraphContent
          type="paragraph"
          data={{ format: "markdown", text: data.caption }}
        />
      </div>
    </div>
  )
}
