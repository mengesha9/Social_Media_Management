# Degen Scraper

Pipeline for generating AI character files and training datasets by scraping public figures' online presence across Twitter and blogs.

> ⚠️ **IMPORTANT**: Create a new Twitter account for this tool. DO NOT use your main account as it may trigger Twitter's automation detection and result in account restrictions.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the `.env.example` into a `.env` file:

   ```properties
   # (Required) Twitter Authentication
   TWITTER_USERNAME=     # your twitter username
   TWITTER_PASSWORD=     # your twitter password
   TWITTER_EMAIL=        # your twitter email

   # (Optional) Twitter Cookies for Cloudflare Bypass
   TWITTER_COOKIES=     # JSON string of Twitter cookies (see below)

   # (Optional) Blog Configuration
   BLOG_URLS_FILE=      # path to file containing blog URLs

   # (Optional) Scraping Configuration
   MAX_TWEETS=          # max tweets to scrape
   MAX_RETRIES=         # max retries for scraping
   RETRY_DELAY=         # delay between retries
   MIN_DELAY=           # minimum delay between requests
   MAX_DELAY=           # maximum delay between requests
   ```

## Bypassing Cloudflare Protection

If you're encountering Cloudflare blocks when using the scraper, you can use cookie-based authentication to bypass it:

1. Run the cookie extractor script:

   ```bash
   npm run get-cookies
   ```

2. A browser window will open. Log in to Twitter manually.

3. After logging in, press Enter in the terminal to extract and save your cookies.

4. The script will automatically update your `.env` file with the `TWITTER_COOKIES` variable.

5. Now you can run the scraper without being blocked by Cloudflare.

## Troubleshooting Cloudflare Issues

If you're still encountering issues with Cloudflare blocking:

1. Make sure your cookies are fresh by running the `get-cookies` script again:

   ```bash
   npm run get-cookies
   ```

2. Run the debug script to check if your cookies are working correctly:

   ```bash
   npm run debug-cookies
   ```

3. If you see the error `Cannot read properties of undefined (reading 'cookies')`, it means there's an issue with the cookie format. Try these solutions:

   - Make sure your `.env` file has the correct format for `TWITTER_COOKIES`
   - Run the `get-cookies` script again to refresh your cookies
   - Check if your Twitter account is still valid and not locked

4. If you're using a VPN or proxy, try disabling it as Cloudflare might be blocking those IP addresses.

5. Note that Twitter has rebranded to X.com, but the scraper still uses twitter.com domains. The cookie conversion is handled automatically.

## Usage

### Twitter Collection

```bash
npm run twitter -- username
```

Example: `npm run twitter -- pmarca`

### Blog Collection

```bash
npm run blog
```

### Generate Character

```bash
npm run character -- username
```

Example: `npm run character -- pmarca`

### Finetune

```bash
npm run finetune
```

### Finetune (with test)

```bash
npm run finetune:test
```

### Generate Virtuals Character Card

https://whitepaper.virtuals.io/developer-documents/agent-contribution/contribute-to-cognitive-core#character-card-and-goal-samples

Run this after Twitter Collection step

```bash
npm run generate-virtuals -- username date
```

Example: `npm run generate-virtuals -- pmarca 2024-11-29`
Example without date: `npm run generate-virtuals -- pmarca`

The generated character file will be in the `pipeline/[username]/[date]/character/character.json` directory.
The generated tweet dataset file will be in `pipeline/[username]/[date]/raw/tweets.json`.
