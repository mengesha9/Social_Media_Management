#!/usr/bin/env node

/**
 * This script helps debug cookie loading issues in the Twitter scraper.
 * It loads the cookies from the .env file and tests if they can be used with the scraper.
 */

import dotenv from "dotenv";
import { Scraper } from "agent-twitter-client";
import path from "path";
import fs from "fs/promises";
import { fileURLToPath } from "url";

// Load environment variables
dotenv.config();

// Get the directory name of the current module
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");

// Function to convert cookie object to tough-cookie format
function formatCookieForToughCookie(cookie) {
  // Create a cookie string in the format: name=value
  return `${cookie.name}=${cookie.value}`;
}

async function main() {
  console.log("🔍 Twitter Cookie Debugger 🔍");
  console.log(
    "This script will help debug cookie loading issues in the Twitter scraper.\n"
  );

  // Check if TWITTER_COOKIES is defined
  if (
    !process.env.TWITTER_COOKIES ||
    process.env.TWITTER_COOKIES.trim() === ""
  ) {
    console.error(
      "❌ TWITTER_COOKIES environment variable is not defined or is empty."
    );
    console.log(
      "Please run the get-cookies script first to populate the TWITTER_COOKIES variable."
    );
    process.exit(1);
  }

  try {
    console.log("Parsing cookies from environment variable...");

    // Get the raw cookie string
    const rawCookieString = process.env.TWITTER_COOKIES;
    console.log(
      `Raw cookie string length: ${rawCookieString.length} characters`
    );

    // Try to clean up the string if needed
    let cleanedCookieString = rawCookieString;

    // Remove any extra quotes at the beginning and end
    if (
      cleanedCookieString.startsWith('"') &&
      cleanedCookieString.endsWith('"')
    ) {
      cleanedCookieString = cleanedCookieString.slice(1, -1);
    }

    // Try to parse the cookies
    let cookies;
    try {
      cookies = JSON.parse(cleanedCookieString);
    } catch (parseError) {
      console.error(`JSON parse error: ${parseError.message}`);
      console.log("Trying to fix common JSON formatting issues...");

      // Try to fix common JSON formatting issues
      // Replace escaped quotes with actual quotes
      cleanedCookieString = cleanedCookieString.replace(/\\"/g, '"');

      // Try parsing again
      try {
        cookies = JSON.parse(cleanedCookieString);
      } catch (secondParseError) {
        console.error(`Still couldn't parse JSON: ${secondParseError.message}`);
        console.log("Showing the first 100 characters of the cookie string:");
        console.log(cleanedCookieString.substring(0, 100) + "...");
        process.exit(1);
      }
    }

    console.log(`✅ Successfully parsed ${cookies.length} cookies.`);

    // Print cookie domains
    const domains = new Set(cookies.map((cookie) => cookie.domain));
    console.log(`Cookie domains: ${Array.from(domains).join(", ")}`);

    // Convert x.com domains to twitter.com for compatibility
    const convertedCookies = cookies.map((cookie) => {
      const cookieCopy = { ...cookie };
      if (cookieCopy.domain && cookieCopy.domain.includes("x.com")) {
        cookieCopy.domain = cookieCopy.domain.replace("x.com", "twitter.com");
      }
      return cookieCopy;
    });

    // Format cookies for tough-cookie library
    const formattedCookies = convertedCookies.map((cookie) => {
      return {
        key: cookie.name,
        value: cookie.value,
        domain: cookie.domain,
        path: cookie.path,
        expires:
          cookie.expires > 0 ? new Date(cookie.expires * 1000) : undefined,
        httpOnly: cookie.httpOnly,
        secure: cookie.secure,
        sameSite: cookie.sameSite,
      };
    });

    console.log("Creating Scraper instance...");
    const scraper = new Scraper();

    // Check if setCookies method exists
    if (typeof scraper.setCookies !== "function") {
      console.error(
        "❌ setCookies method is not available on the Scraper object."
      );
      console.log(
        "This might be due to an incompatible version of agent-twitter-client."
      );

      // Check agent-twitter-client version
      try {
        const packageJsonPath = path.join(
          rootDir,
          "node_modules",
          "agent-twitter-client",
          "package.json"
        );
        const packageJson = JSON.parse(
          await fs.readFile(packageJsonPath, "utf8")
        );
        console.log(`agent-twitter-client version: ${packageJson.version}`);
      } catch (error) {
        console.error(
          `Error reading agent-twitter-client package.json: ${error.message}`
        );
      }

      process.exit(1);
    }

    console.log("Setting cookies...");
    try {
      // Try using the formatted cookies
      await scraper.setCookies(formattedCookies);
      console.log("✅ Successfully set cookies with formatted objects.");
    } catch (error) {
      console.error(
        `Error setting cookies with formatted objects: ${error.message}`
      );

      // Try using simple cookie strings as fallback
      try {
        const cookieStrings = convertedCookies.map(formatCookieForToughCookie);
        await scraper.setCookies(cookieStrings);
        console.log("✅ Successfully set cookies with simple strings.");
      } catch (stringError) {
        console.error(
          `Error setting cookies with strings: ${stringError.message}`
        );
        process.exit(1);
      }
    }

    console.log("Checking if logged in...");
    const isLoggedIn = await scraper.isLoggedIn();
    console.log(
      `Login status: ${isLoggedIn ? "✅ Logged in" : "❌ Not logged in"}`
    );

    if (isLoggedIn) {
      console.log("🎉 Cookie authentication is working correctly!");
    } else {
      console.log("❌ Cookie authentication failed.");
      console.log(
        "This might be due to expired cookies or incompatible domains."
      );
      console.log(
        "Try running the get-cookies script again to refresh your cookies."
      );
    }
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
    console.error(error.stack);
  }
}

main().catch(console.error);
