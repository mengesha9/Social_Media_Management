import { Tokenizer } from "@anush008/tokenizers";
import path from "path";
import { fileURLToPath } from "url";

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Singleton instance
let bertTokenizer: Tokenizer | null = null;
let initializationPromise: Promise<void> | null = null;

/**
 * Initialize the BERT tokenizer
 * This should be called once when the application starts
 */
export async function initializeBertTokenizer(): Promise<void> {
  if (bertTokenizer) {
    return; // Already initialized
  }

  // If initialization is already in progress, return the existing promise
  if (initializationPromise) {
    return initializationPromise;
  }

  // Create and store the initialization promise
  initializationPromise = (async () => {
    try {
      // Try multiple path resolutions to handle different runtime environments
      const possiblePaths = [
        path.join(__dirname, "bert-base-uncased-tokenizer.json"),
        path.join(
          process.cwd(),
          "src/character/refinement/newLoop/tokenizer/bert-base-uncased-tokenizer.json"
        ),
        path.join(
          process.cwd(),
          "express-api/src/character/refinement/newLoop/tokenizer/bert-base-uncased-tokenizer.json"
        ),
      ];

      let tokenizerPath: string | null = null;
      for (const p of possiblePaths) {
        try {
          const fs = await import("fs");
          await fs.promises.access(p);
          tokenizerPath = p;
          break;
        } catch {
          // Try next path
        }
      }

      if (!tokenizerPath) {
        throw new Error(
          `BERT tokenizer file not found in any of: ${possiblePaths.join(", ")}`
        );
      }

      bertTokenizer = await Tokenizer.fromFile(tokenizerPath);
      console.log(
        `BERT tokenizer initialized successfully from: ${tokenizerPath}`
      );
    } catch (error) {
      console.error("Failed to initialize BERT tokenizer:", error);
      initializationPromise = null; // Reset on failure
      throw new Error(`Failed to initialize BERT tokenizer: ${error}`);
    }
  })();

  return initializationPromise;
}

/**
 * Get the BERT tokenizer instance
 * Throws if not initialized
 */
export function getBertTokenizer(): Tokenizer {
  if (!bertTokenizer) {
    throw new Error(
      "BERT tokenizer not initialized. Call initializeBertTokenizer() first."
    );
  }
  return bertTokenizer;
}

/**
 * Tokenize a single text
 */
export async function tokenizeText(text: string): Promise<string[]> {
  // Ensure tokenizer is initialized
  if (!bertTokenizer && !initializationPromise) {
    await initializeBertTokenizer();
  } else if (initializationPromise) {
    await initializationPromise;
  }

  const tokenizer = getBertTokenizer();
  const encoding = await tokenizer.encode(text);
  return encoding.getTokens();
}

/**
 * Tokenize multiple texts in batch
 */
export async function tokenizeBatch(texts: string[]): Promise<string[][]> {
  // Ensure tokenizer is initialized
  if (!bertTokenizer && !initializationPromise) {
    await initializeBertTokenizer();
  } else if (initializationPromise) {
    await initializationPromise;
  }

  const tokenizer = getBertTokenizer();
  const encodings = await tokenizer.encodeBatch(texts);
  return encodings.map((encoding) => encoding.getTokens());
}

/**
 * Get token IDs for a text (useful for debugging)
 */
export async function getTokenIds(text: string): Promise<number[]> {
  const tokenizer = getBertTokenizer();
  const encoding = await tokenizer.encode(text);
  return encoding.getIds();
}

/**
 * Decode token IDs back to text
 * @param ids - Array of token IDs to decode
 * @param skipSpecialTokens - Whether to skip special tokens like [CLS], [SEP] (default: true)
 */
export async function decodeTokenIds(
  ids: number[],
  skipSpecialTokens: boolean = true
): Promise<string> {
  const tokenizer = getBertTokenizer();
  return await tokenizer.decode(ids, skipSpecialTokens);
}
