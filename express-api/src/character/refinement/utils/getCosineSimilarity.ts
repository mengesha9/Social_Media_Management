import { Together } from "together-ai"

const togetherKey = process.env.TOGETHER_API_KEY

if (!togetherKey) {
  throw new Error("TOGETHER_API_KEY is not set")
}

const together = new Together({
  apiKey: togetherKey,
})

const getCosineSimilarityInLoop = async (
  realTweets: string[],
  generatedTweets: string[]
) => {
  const realText = realTweets.join(" ")
  const generatedText = generatedTweets.join(" ")

  try {
    const embeddings = await together.embeddings.create({
      model: "togethercomputer/m2-bert-80M-8k-retrieval",
      input: [realText, generatedText],
    })

    const realEmbedding = embeddings.data[0].embedding
    const generatedEmbedding = embeddings.data[1].embedding

    // for math notation
    const vecA = realEmbedding
    const vecB = generatedEmbedding

    const dotProduct = vecA.reduce((sum, val, i) => sum + val * vecB[i], 0)
    const magnitudeA = Math.sqrt(vecA.reduce((sum, val) => sum + val * val, 0))
    const magnitudeB = Math.sqrt(vecB.reduce((sum, val) => sum + val * val, 0))

    const cosineSimilarity = dotProduct / (magnitudeA * magnitudeB)

    return cosineSimilarity
  } catch (error) {
    console.error("Error calculating cosine similarity:", error)
    return 0
  }
}

export async function getCosineSimilarity(
  realTweets: string[],
  generatedTweets: string[]
) {
  return await getCosineSimilarityInLoop(realTweets, generatedTweets)
  // for now
  // let cosinePromises: Promise<number>[] = []
  // realTweets.forEach((tweets) => {
  //   if (tweets.length !== generatedTweets.length) {
  //     console.log(
  //       `[WARN] (getCosineSimilarity): real and generated tweets are differing lengths, this will skew results. Got real: ${tweets.length} and generated: ${generatedTweets.length}`
  //     )
  //   }
  //   cosinePromises.push(getCosineSimilarityInLoop(tweets, generatedTweets))
  // })
  // const resolvedCosineSim = await Promise.all(cosinePromises)
  // return (
  //   resolvedCosineSim.reduce((acc, curr) => acc + curr, 0) /
  //   resolvedCosineSim.length
  // )
}
