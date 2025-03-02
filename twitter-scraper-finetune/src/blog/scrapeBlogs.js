import axios from "axios";
import * as cheerio from "cheerio";
import fs from "fs"; // Change to synchronous fs
import path from "path";
import { fileURLToPath } from "url";

// Handle __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Input and output file paths
const inputFilePath = path.join(__dirname, "blogList.txt");
const outputFilePath = path.join(__dirname, "articles.jsonl");

// Common header/footer phrases to filter out
const filterPhrases = [
  "Pmarchive",
  "Fictive Kin",
  "Get the ebook",
  "Marc Andreessen's blog",
];

// Custom headers for different sites
const headers = {
  default: {
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
    Accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
    "Accept-Encoding": "gzip, deflate, br",
    Connection: "keep-alive",
    "Upgrade-Insecure-Requests": "1",
  },
  reddit: {
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    Accept: "application/json",
  },
};

// Function to read URLs from file
function loadUrlsFromFile() {
  try {
    const data = fs.readFileSync(inputFilePath, "utf8");
    return data.split("\n").filter((url) => url.trim() !== "");
  } catch (error) {
    console.error(`Error reading ${inputFilePath}:`, error.message);
    return [];
  }
}

// Function to determine site type from URL
function getSiteType(url) {
  if (url.includes("reddit.com")) return "reddit";
  if (url.includes("medium.com")) return "medium";
  return "default";
}

// Function to extract text content from HTML
function extractTextContent($, selector) {
  return $(selector)
    .map((_, el) => $(el).text().trim())
    .get()
    .filter((text) => text.length > 0)
    .join("\n");
}

// Function to extract links from HTML
function extractLinks($, selector) {
  return $(selector)
    .map((_, el) => $(el).attr("href"))
    .get()
    .filter((href) => href && !href.startsWith("#"));
}

// Function to convert Reddit URL to JSON API URL
function getRedditApiUrl(url) {
  // Remove trailing slash and query parameters
  url = url.split("?")[0].replace(/\/$/, "");
  // Handle old.reddit.com URLs
  url = url.replace("old.reddit.com", "reddit.com");
  // Handle www.reddit.com URLs
  url = url.replace("www.reddit.com", "reddit.com");
  // Add .json extension
  return url + ".json";
}

// Function to extract Reddit content including comments
async function fetchRedditContent(url) {
  try {
    // First try the API
    const apiUrl = getRedditApiUrl(url);
    console.log(`Fetching Reddit API URL: ${apiUrl}`);

    const response = await axios.get(apiUrl, {
      headers: {
        ...headers.reddit,
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
      timeout: 10000,
    });

    const data = response.data;

    // Handle API response
    if (Array.isArray(data) && data.length > 0) {
      const postData = data[0]?.data?.children?.[0]?.data;
      const commentsData = data[1]?.data?.children || [];

      if (postData) {
        // Extract top-level comments
        const comments = commentsData
          .map((comment) => comment.data)
          .filter((comment) => comment && !comment.stickied && comment.body)
          .map((comment) => ({
            author: comment.author || "[deleted]",
            text: comment.body || "",
            score: comment.score || 0,
          }));

        return {
          title: postData.title || "",
          text: postData.selftext || "",
          url: postData.url || "",
          author: postData.author || "[deleted]",
          subreddit: postData.subreddit_name_prefixed || "",
          score: postData.score || 0,
          comments: comments.slice(0, 10), // Get top 10 comments
        };
      }
    }

    // If API fails, try HTML scraping
    console.log("Falling back to HTML scraping for Reddit...");
    const htmlResponse = await axios.get(url, {
      headers: headers.default,
      timeout: 10000,
    });

    const $ = cheerio.load(htmlResponse.data);

    // Get post title
    const title = $("h1").first().text().trim();

    // Get post content
    const postContent =
      $('[data-test-id="post-content"]').text().trim() ||
      $(".sitetable.linklisting").text().trim() ||
      $('[data-click-id="text"]').text().trim();

    // Get comments
    const comments = [];
    $(".Comment").each((_, element) => {
      const $comment = $(element);
      const author = $comment.find(".author").text().trim();
      const text = $comment.find(".RichTextJSON-root").text().trim();
      const score = parseInt($comment.find(".score.unvoted").text()) || 0;

      if (text && author) {
        comments.push({ author, text, score });
      }
    });

    return {
      title,
      text: postContent,
      url,
      author: $(".author").first().text().trim() || "[unknown]",
      subreddit: $(".subreddit").first().text().trim() || "",
      score: parseInt($(".score.unvoted").first().text()) || 0,
      comments: comments.slice(0, 10),
    };
  } catch (error) {
    console.error("Reddit fetch error:", {
      message: error.message,
      url,
      status: error.response?.status,
    });
    return null;
  }
}

// Function to extract general webpage content
async function fetchWebpageContent(url) {
  try {
    const response = await axios.get(url, {
      headers: headers.default,
      timeout: 10000,
    });

    const $ = cheerio.load(response.data);

    // Remove unwanted elements
    $("script, style, noscript, iframe, img").remove();

    // Try to find the main content
    const selectors = [
      "article",
      ".article",
      ".post",
      ".content",
      "main",
      "#main",
      ".main",
      "[role='main']",
    ];

    let mainContent = "";
    for (const selector of selectors) {
      const content = extractTextContent($, selector);
      if (content.length > mainContent.length) {
        mainContent = content;
      }
    }

    // If no main content found, try to get relevant text content
    if (!mainContent) {
      mainContent = extractTextContent($, "p, h1, h2, h3, h4, h5, h6");
    }

    // Get metadata
    const title =
      $("title").text().trim() ||
      $("h1").first().text().trim() ||
      $("meta[property='og:title']").attr("content") ||
      "";

    const description =
      $("meta[name='description']").attr("content") ||
      $("meta[property='og:description']").attr("content") ||
      "";

    // Get all links
    const links = extractLinks($, "a");

    return {
      title,
      description,
      content: mainContent,
      url,
      links,
    };
  } catch (error) {
    console.error(`Error fetching webpage: ${error.message}`);
    return null;
  }
}

// Function to fetch and parse article content
export async function fetchArticleText(url) {
  const siteType = getSiteType(url);
  console.log(`Fetching article from ${url} (type: ${siteType})`);

  try {
    let content;

    switch (siteType) {
      case "reddit":
        console.log("Processing as Reddit content");
        content = await fetchRedditContent(url);
        if (content) {
          let text = `Title: ${content.title}\n\n`;
          text += `Subreddit: ${content.subreddit}\n`;
          text += `Author: ${content.author}\n`;
          text += `Score: ${content.score}\n`;
          text += `Posted: ${content.created}\n\n`;
          text += `Content:\n${content.text}\n\n`;

          if (content.url && !content.url.includes(url)) {
            text += `Link: ${content.url}\n\n`;
          }

          if (content.comments && content.comments.length > 0) {
            text += "Top Comments:\n\n";
            content.comments.forEach((comment, i) => {
              text += `${i + 1}. By ${comment.author} (Score: ${
                comment.score
              }):\n${comment.text}\n\n`;
            });
          }
          console.log("Successfully processed Reddit content");
          return text;
        }
        break;

      default:
        console.log("Processing as general webpage");
        content = await fetchWebpageContent(url);
        if (content) {
          let text = `Title: ${content.title}\n\n`;
          if (content.description) {
            text += `Description: ${content.description}\n\n`;
          }
          text += `Content:\n${content.content}\n\n`;
          if (content.links && content.links.length > 0) {
            text += `Related Links:\n${content.links.slice(0, 5).join("\n")}\n`;
          }
          console.log(
            `Successfully processed webpage (${text.length} characters)`
          );
          return text;
        } else {
          console.warn("No content extracted from webpage");
        }
        break;
    }
  } catch (error) {
    console.error(`Error fetching ${url}:`, error.message);
    if (error.response) {
      console.error(`Status: ${error.response.status}`);
      console.error(`Headers:`, error.response.headers);
    }
    return null;
  }

  console.warn(`No content could be extracted from ${url}`);
  return null;
}

// Function to write JSONL entries
function appendToJsonlFile(text) {
  if (!text || text.trim().length === 0) {
    console.warn("Empty content, skipping...");
    return false;
  }
  try {
    const jsonlEntry = JSON.stringify({ text }) + "\n";
    fs.appendFileSync(outputFilePath, jsonlEntry, "utf8");
    return true;
  } catch (error) {
    console.error("Error writing to file:", error);
    return false;
  }
}

// Main function to process each URL
async function processArticles() {
  // Clear existing file if it exists
  try {
    if (fs.existsSync(outputFilePath)) {
      fs.unlinkSync(outputFilePath);
    }
    // Create empty file
    fs.writeFileSync(outputFilePath, "", "utf8");
  } catch (error) {
    console.error("Error initializing output file:", error);
    return;
  }

  const urls = loadUrlsFromFile();
  if (urls.length === 0) {
    console.log("No URLs found in the input file.");
    return;
  }

  let successCount = 0;
  let failureCount = 0;

  for (const url of urls) {
    console.log(`\nProcessing ${url}`);
    try {
      const articleText = await fetchArticleText(url);

      if (articleText && articleText.trim().length > 0) {
        if (appendToJsonlFile(articleText)) {
          console.log(
            `Successfully saved article (${articleText.length} characters)`
          );
          // Log a preview of the content
          console.log("Preview of saved content:");
          console.log(articleText.slice(0, 200) + "...\n");
          successCount++;
        } else {
          console.warn(`Failed to write article from ${url} to file`);
          failureCount++;
        }
      } else {
        console.warn(`Failed to extract content from ${url}`);
        failureCount++;
      }
    } catch (error) {
      console.error(`Error processing ${url}:`, error);
      failureCount++;
    }
  }

  console.log(`\nScraping completed:`);
  console.log(`- Successfully scraped: ${successCount} articles`);
  console.log(`- Failed to scrape: ${failureCount} articles`);
  console.log(`- Output file: ${outputFilePath}`);

  // Verify file contents
  try {
    const fileSize = fs.statSync(outputFilePath).size;
    console.log(`- Output file size: ${fileSize} bytes`);
    if (fileSize === 0) {
      console.error("Warning: Output file is empty!");
    }
  } catch (error) {
    console.error("Error verifying output file:", error);
  }
}

// Run the script
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  processArticles();
}
