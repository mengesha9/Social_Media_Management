#!/usr/bin/env node

/**
 * This script helps users get their Twitter cookies and add them to the .env file.
 * It launches a browser, lets the user log in to Twitter manually, and then saves the cookies.
 */

import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import AdblockerPlugin from "puppeteer-extra-plugin-adblocker";
import fs from "fs/promises";
import path from "path";
import readline from "readline";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

// Configure puppeteer stealth
puppeteer.use(StealthPlugin());
puppeteer.use(AdblockerPlugin({ blockTrackers: true }));

// Get the directory name of the current module
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");

// Create readline interface for user input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// Function to prompt user
const prompt = (question) =>
  new Promise((resolve) => rl.question(question, resolve));

async function main() {
  console.log("🍪 Twitter Cookie Extractor 🍪");
  console.log(
    "This script will help you get your Twitter cookies to bypass Cloudflare protection."
  );
  console.log("A browser window will open. Please log in to Twitter manually.");
  console.log(
    "After you log in, the script will extract your cookies and update your .env file.\n"
  );

  await prompt("Press Enter to continue...");

  console.log("\n🚀 Launching browser...");

  const browser = await puppeteer.launch({
    headless: false,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-blink-features=AutomationControlled",
      "--window-size=1280,800",
    ],
  });

  try {
    const page = await browser.newPage();

    // Set a realistic viewport
    await page.setViewport({
      width: 1280,
      height: 800,
      deviceScaleFactor: 1,
    });

    console.log("📱 Opening Twitter...");
    await page.goto("https://x.com/i/flow/login", {
      waitUntil: "networkidle2",
    });

    console.log("\n🔑 Please log in to Twitter in the browser window.");
    console.log("⏳ Waiting for you to complete the login process...");

    // Wait for user to log in manually
    await prompt(
      "\nAfter you have successfully logged in to Twitter, press Enter to continue..."
    );

    // Check if we're logged in by looking for specific elements
    const isLoggedIn = await page.evaluate(() => {
      return (
        document.querySelector('[data-testid="AppTabBar_Home_Link"]') !== null
      );
    });

    if (!isLoggedIn) {
      console.log("⚠️ It seems you are not logged in to Twitter yet.");
      console.log("Please complete the login process in the browser window.");
      await prompt("Press Enter after you have successfully logged in...");
    }

    // Extract cookies
    console.log("🔍 Extracting cookies...");
    const cookies = await page.cookies();

    // Format cookies as JSON string
    const cookiesJson = JSON.stringify(cookies);

    // Save cookies to a temporary file
    const cookiesPath = path.join(rootDir, "cookies");
    await fs.mkdir(cookiesPath, { recursive: true });
    await fs.writeFile(
      path.join(cookiesPath, "twitter_cookies.json"),
      cookiesJson
    );

    console.log("✅ Cookies extracted successfully!");

    // Update .env file
    const envPath = path.join(rootDir, ".env");
    let envContent = "";

    try {
      envContent = await fs.readFile(envPath, "utf8");
    } catch (error) {
      console.error("⚠️ Could not read .env file:", error.message);
      console.log("Creating a new .env file...");
    }

    // Escape quotes in the JSON string
    const escapedCookiesJson = cookiesJson.replace(/"/g, '\\"');

    // Check if TWITTER_COOKIES already exists in the .env file
    if (envContent.includes("TWITTER_COOKIES=")) {
      // Replace existing TWITTER_COOKIES line
      envContent = envContent.replace(
        /TWITTER_COOKIES=.*/,
        `TWITTER_COOKIES="${escapedCookiesJson}"`
      );
    } else {
      // Add TWITTER_COOKIES to the .env file
      envContent += `\n# Twitter cookies for authentication (added by get-twitter-cookies.js)\nTWITTER_COOKIES="${escapedCookiesJson}"\n`;
    }

    // Write updated content back to .env file
    await fs.writeFile(envPath, envContent);

    console.log("✅ .env file updated with Twitter cookies!");
    console.log(
      "🎉 You can now run the Twitter scraper without Cloudflare blocking!"
    );
  } catch (error) {
    console.error("❌ Error:", error.message);
  } finally {
    await browser.close();
    rl.close();
  }
}

main().catch(console.error);
