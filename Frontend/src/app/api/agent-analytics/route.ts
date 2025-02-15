import { db } from "@/lib/firebase/firebase"
import { collection } from "firebase/firestore"
import { doc, getDoc } from "firebase/firestore"
import { NextResponse } from "next/server"

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const agent = await getDoc(doc(collection(db, "agents"), params.id))
  const data = await agent.data()
  return NextResponse.json(data)
}

const obj = {
  agentId: "",
  userId: "",
  // YYYY-MM-DD-HH : {
  //   postCount: 0,
  //   likeCount: 0,
  //   retweetCount: 0,
  //   quoteCount: 0,
  //   replyCount: 0,
  // }
  hourlyAggregates: {
    "2025-02-10-3": {
      postCount: 1,
      likeCount: 0,
      retweetCount: 0,
      quoteCount: 0,
      replyCount: 0,
    },
    "2025-02-10-4": {
      postCount: 0,
      likeCount: 1,
      retweetCount: 0,
      quoteCount: 0,
      replyCount: 0,
    },
  },
  // YYYY-MM-DD

  dailyAggregates: {
    "2025-02-10": {
      postCount: 1,
      likeCount: 1,
      retweetCount: 0,
      quoteCount: 0,
      replyCount: 0,
    },
  },
}
