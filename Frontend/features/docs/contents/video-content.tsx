import { videoContent } from "@/types/docs"
import ParagraphContent from "./paragraph-content"
import VideoPlayer from "./ui/video-player"

export default async function VideoContent({ data }: { data: videoContent }) {
  return (
    <div className="hidden w-full flex-col gap-2 rounded-md border border-gray-200 p-2 lg:flex">
      <div className="flex h-fit w-full overflow-hidden rounded-lg bg-gray-100">
        <VideoPlayer url={data.url} autoPlay={data.autoPlay} />
      </div>
      <div className="my-2 flex flex-col items-center">
        <ParagraphContent
          type="paragraph"
          data={{ format: "markdown", text: data.caption }}
        />
      </div>
    </div>
  )
}
