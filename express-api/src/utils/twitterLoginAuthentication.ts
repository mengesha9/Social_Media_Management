import dotenv from 'dotenv';
dotenv.config({path: '../../.env'});

import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';


// Configure advanced stealth
puppeteer.use(StealthPlugin({
  enabledEvasions: new Set([
    'chrome.app',
    'chrome.csi', 
    'chrome.loadTimes',
    'chrome.runtime',
    'defaultArgs',
    'iframe.contentWindow',
    'media.codecs',
    'navigator.hardwareConcurrency',
    'navigator.languages', 
    'navigator.permissions',
    'navigator.plugins',
    'navigator.webdriver',
    'sourceurl',
    'user-agent-override',
    'webgl.vendor',
    'window.outerdimensions'
  ])
}));

class CloudflareBypassCredentialVerifier {
  constructor(options = {}) {
    this.browser = null;  // @ts-ignore
    this.page = null; // @ts-ignore 
    this.cookies = options.cookies; // @ts-ignore
    this.proxy = options.proxy; // @ts-ignore
    this.userAgent = options.userAgent; // @ts-ignore
    this.sessionId = Math.random().toString(36).substring(7); // @ts-ignore
    
    // Default residential proxy list (you can add your own)
      this.proxies = options.proxies || []; // @ts-ignore
    this.currentProxyIndex = 0; // @ts-ignore
  }

  // Generate realistic browser fingerprint
  generateFingerprint() {
    const screens = [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
      { width: 1440, height: 900 },
      { width: 1536, height: 864 },
      { width: 1600, height: 900 }
    ];
    
    const userAgents = [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36'
    ];

    const screen = screens[Math.floor(Math.random() * screens.length)];
    const userAgent = userAgents[Math.floor(Math.random() * userAgents.length)];
    
    return { screen, userAgent };
  }

  // Parse cookies from string format
  parseCookies(cookieString: string) {
    if (!cookieString) return [];
    
    return cookieString.split(';').map((cookie: string) => {
      const [name, value] = cookie.trim().split('=');
      if (!name || !value) return null;
      
      return {
        name: name.trim(),
        value: value.trim(),
        domain: '.x.com',
        path: '/',
        httpOnly: false,
        secure: true,
        sameSite: 'None'
      };
    }).filter(Boolean);
  }

  // Get next proxy in rotation
  getNextProxy() {
    if (!this.proxies.length) return null;
    
    const proxy = this.proxies[this.currentProxyIndex];
    this.currentProxyIndex = (this.currentProxyIndex + 1) % this.proxies.length;
    return proxy;
  }

  async createStealthBrowser() {
    const fingerprint = this.generateFingerprint();
    const proxy = this.proxy || this.getNextProxy();
    
    console.log(`🎭 Creating stealth browser (Session: ${this.sessionId})...`);
    if (proxy) console.log(`🌐 Using proxy: ${proxy.replace(/\/\/.*:.*@/, '//***:***@')}`);

    const browserArgs = [
      '--no-sandbox',
      '--disable-setuid-sandbox', 
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
      '--disable-gpu',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor',
      '--disable-features=site-per-process',
      '--disable-blink-features=AutomationControlled',
      '--disable-background-networking',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-client-side-phishing-detection',
      '--disable-component-update',
      '--disable-default-apps',
      '--disable-domain-reliability',
      '--disable-extensions',
      '--disable-features=TranslateUI',
      '--disable-hang-monitor',
      '--disable-ipc-flooding-protection',
      '--disable-popup-blocking',
      '--disable-prompt-on-repost',
      '--disable-sync',
      '--disable-translate',
      '--metrics-recording-only',
      '--no-default-browser-check',
      '--no-pings',
      '--password-store=basic',
      '--use-mock-keychain',
      '--hide-scrollbars',
      '--mute-audio',
      `--window-size=${fingerprint.screen.width},${fingerprint.screen.height}`,
      '--disable-features=VizDisplayCompositor'
    ];

    // Add proxy if available
    if (proxy) {
      browserArgs.push(`--proxy-server=${proxy}`);
    }

    this.browser = await puppeteer.launch({
      headless: false, // Keep visible for debugging
      args: browserArgs,
      ignoreDefaultArgs: ['--enable-automation'],
      defaultViewport: null,
      executablePath: process.platform === 'darwin' ? 
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 
        undefined
    });

    this.page = await this.browser.newPage();

    // Set user agent
    await this.page.setUserAgent(fingerprint.userAgent);

    // Set realistic headers
    await this.page.setExtraHTTPHeaders({
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Accept-Language': 'en-US,en;q=0.9',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
      'sec-ch-ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"macOS"',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate', 
      'Sec-Fetch-Site': 'none',
      'Sec-Fetch-User': '?1',
      'Upgrade-Insecure-Requests': '1',
      'DNT': '1'
    });

    // Advanced anti-detection
    await this.page.evaluateOnNewDocument(() => {
      // Remove webdriver property
      Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined,
      });

      // Mock plugins
      Object.defineProperty(navigator, 'plugins', {
        get: () => [
          { name: 'Chrome PDF Plugin', description: 'Portable Document Format' },
          { name: 'Chrome PDF Viewer', description: 'PDF Viewer' },
          { name: 'Native Client', description: 'Native Client' }
        ],
      });

      // Mock languages
      Object.defineProperty(navigator, 'languages', {
        get: () => ['en-US', 'en'],
      });

      // Mock permissions
      Object.defineProperty(navigator, 'permissions', {
        get: () => ({
          query: () => Promise.resolve({ state: 'granted' }),
        }),
      });

      // Mock chrome runtime
      window.chrome = {
        runtime: {},
        app: {},
        csi: {},
        loadTimes: () => ({})
      };

          // Remove automation traces
          delete window.cdc_adoQpoasnfa76pfcZLmcfl_Array;
          delete window.cdc_adoQpoasnfa76pfcZLmcfl_Promise;
          delete window.cdc_adoQpoasnfa76pfcZLmcfl_Symbol;

          // Override Date to appear more human
      const originalDate = Date;
      Date = new Proxy(Date, {
        construct(target, args) {
          if (args.length === 0) {
            return new originalDate();
          }
          return new originalDate(...args);
        }
      });

      // Mock battery API
      Object.defineProperty(navigator, 'getBattery', {
        get: () => () => Promise.resolve({
          charging: true,
          chargingTime: Infinity,
          dischargingTime: Infinity,
          level: 1
        })
      });
    });

    // Set cookies if provided
    if (this.cookies) {
      console.log('🍪 Setting session cookies...');
      try {
        const cookieArray = typeof this.cookies === 'string' ? 
          this.parseCookies(this.cookies) : this.cookies;
        
        if (cookieArray.length > 0) {
          await this.page.setCookie(...cookieArray);
            console.log(`✅ Set ${cookieArray.length} cookies`);
        }
      } catch (error) {
        console.log(`⚠️ Cookie error: ${error.message}`);
      }
    }

    return this.page;
  }

  async navigateWithRetry(url, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`🌐 Navigation attempt ${attempt}/${maxRetries} to ${url}...`);
        
        // Random delay before navigation
        await this.humanDelay(2000, 4000);
        
        await this.page.goto(url, {
          waitUntil: 'domcontentloaded',
          timeout: 45000
        });

        // Wait for potential Cloudflare challenge
        await this.humanDelay(3000, 6000);

        const content = await this.page.content();
        const title = await this.page.title();
        const currentUrl = this.page.url();

        // Check for Cloudflare
        if (content.includes('Cloudflare') || 
            content.includes('cf-browser-verification') ||
            title.includes('Just a moment') ||
            content.includes('checking your browser')) {
          
          console.log(`⚠️ Cloudflare detected on attempt ${attempt}`);
          
          if (attempt < maxRetries) {
            console.log('🔄 Waiting for Cloudflare challenge to complete...');
            
            // Wait longer for Cloudflare to complete
            await this.waitForCloudflareCompletion();
            
            const newContent = await this.page.content();
            if (!newContent.includes('Cloudflare') && !newContent.includes('cf-browser-verification')) {
              console.log('✅ Cloudflare challenge passed!');
              return true;
            }
            
            // If still blocked, try with new proxy/session
            console.log('🔄 Still blocked, trying new session...');
            await this.cleanup();
            await this.createStealthBrowser();
            continue;
          }
        } else {
          console.log('✅ Navigation successful!');
          return true;
        }
        
      } catch (error) {
          console.log(`❌ Navigation attempt ${attempt} failed: ${error.message}`);
        
        if (attempt < maxRetries) {
          await this.humanDelay(5000, 10000);
        }
      }
    }
    
    return false;
  }

  async waitForCloudflareCompletion(timeout = 30000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        await this.humanDelay(2000, 3000);
        
        const content = await this.page.content();
        const title = await this.page.title();
        
        if (!content.includes('Cloudflare') && 
            !content.includes('cf-browser-verification') &&
            !title.includes('Just a moment')) {
          return true;
        }
        
        // Look for and interact with Cloudflare elements if needed
        const verifyButton = await this.page.$('#challenge-stage button, .cf-button, [data-testid="cf-chl-continue"]');
        if (verifyButton) {
          console.log('🔘 Found Cloudflare verify button, clicking...');
          await verifyButton.click();
          await this.humanDelay(3000, 5000);
        }
        
      } catch (error) {
        console.log(`Cloudflare wait error: ${error.message}`);
      }
    }
    
    return false;
  }

  async verifyCredentials(username: string, password: string, email: string) {
    try {
      console.log('🔐 Starting advanced credential verification...');
      
      // Create stealth browser
      await this.createStealthBrowser();
      
      // Navigate with retry logic
      const navSuccess = await this.navigateWithRetry('https://x.com/i/flow/login');
      if (!navSuccess) {
        await this.cleanup();
        return {
          valid: null,
          message: 'Failed to bypass Cloudflare protection',
          error: 'CLOUDFLARE_BLOCK'
        };
      }

      // STEP 1: Enter email/username
      console.log('👤 Step 1: Entering email/username...');
      
      await this.humanDelay(2000, 4000);
      
      const usernameSelectors = [
        'input[autocomplete="username"]',
        'input[name="text"]', 
        'input[placeholder*="phone"]',
        'input[placeholder*="email"]',
        'input[placeholder*="username"]',
        'input[data-testid="ocfEnterTextTextInput"]'
      ];
      
      const usernameField = await this.waitForAnySelector(usernameSelectors, 15000);
      if (!usernameField) {
        console.log('❌ Username field not found');
        await this.takeDebugScreenshot('username-field-not-found');
        await this.cleanup();
        return {
          valid: null,
          message: 'Could not find username field',
          error: 'USERNAME_FIELD_NOT_FOUND'
        };
      }

      await this.humanTypeInField(usernameField, username);
      await this.humanDelay(1000, 2000);
      await this.page.keyboard.press('Enter');
      await this.humanDelay(3000, 5000);

      // STEP 2: Handle unusual activity if present
      const currentContent = await this.page.content();
      if (currentContent.includes('unusual login activity') || 
          currentContent.includes('Enter your phone number or username')) {
        
        console.log('⚠️ Step 2: Unusual activity detected...');
        
        const phoneSelectors = [
          'input[placeholder*="Phone"]',
          'input[placeholder*="username"]',
          'input[name="text"]'
        ];
        
        const phoneField = await this.waitForAnySelector(phoneSelectors, 10000);
        if (phoneField) {
          await this.humanTypeInField(phoneField, username);
          await this.humanDelay(1000, 2000);
          await this.page.keyboard.press('Enter');
          await this.humanDelay(3000, 5000);
        }
      }

      // STEP 3: Enter password
      console.log('🔑 Step 3: Entering password...');
      
      const passwordSelectors = [
        'input[name="password"]',
        'input[type="password"]',
        'input[autocomplete="current-password"]'
      ];
      
      const passwordField = await this.waitForAnySelector(passwordSelectors, 15000);
      if (!passwordField) {
        console.log('❌ Password field not found');
        await this.takeDebugScreenshot('password-field-not-found');
        await this.cleanup();
        return {
          valid: null,
          message: 'Could not find password field',
          error: 'PASSWORD_FIELD_NOT_FOUND'
        };
      }

      await this.humanTypeInField(passwordField, password);
      await this.humanDelay(1000, 2000);
      await this.page.keyboard.press('Enter');
      await this.humanDelay(5000, 8000);

      // STEP 4: Check result
      console.log('✅ Checking login result...');
      
      const finalUrl = this.page.url();
      const finalContent = await this.page.content();
      
      // Success indicators
      if (finalUrl.includes('/home') || 
          finalUrl.includes('/following') ||
          finalContent.includes('Home timeline') ||
          finalContent.includes("What's happening")) {
        
        console.log('✅ Login successful!');
        await this.cleanup();
        return {
          valid: true,
          message: 'Credentials verified successfully'
        };
      }
      
      // Failure indicators
      else if (finalContent.includes('Wrong password') ||
               finalContent.includes('Sorry, we could not authenticate') ||
               finalContent.includes('Enter a valid phone number') ||
               finalContent.includes('did not match')) {
        
        console.log('❌ Invalid credentials');
        await this.cleanup();
        return {
          valid: false,
          message: 'Invalid username, password, or email'
        };
      }
      
      // Account issues
      else if (finalContent.includes('suspended') ||
               finalContent.includes('locked') ||
               finalContent.includes('restricted')) {
        
        console.log('⚠️ Account suspended/locked');
        await this.cleanup();
        return {
          valid: null,
          message: 'Account appears to be suspended or locked',
          error: 'ACCOUNT_SUSPENDED'
        };
      }
      
      // Unknown state
      else {
        console.log('⚠️ Unknown login state');
        await this.takeDebugScreenshot('unknown-state');
        await this.cleanup();
        return {
          valid: null,
          message: 'Unable to determine login status',
          error: 'UNCLEAR_RESPONSE'
        };
      }

    } catch (error) {
      console.log(`❌ Verification failed: ${error.message}`);
      await this.cleanup();
      return {
        valid: null,
        message: 'Verification failed due to technical error',
        error: error.message
      };
    }
  }

  async waitForAnySelector(selectors, timeout = 10000) {
    for (const selector of selectors) {
      try {
        await this.page.waitForSelector(selector, { timeout: 2000 });
        const element = await this.page.$(selector);
        if (element) {
          console.log(`Found element with selector: ${selector}`);
          return element;
        }
      } catch (error) {
        // Continue to next selector
      }
    }
    return null;
  }

  async humanTypeInField(element, text) {
    // Click and select all first
    await element.click({ clickCount: 3 });
    await this.humanDelay(200, 500);
    
    // Type with human-like delays
    for (let char of text) {
      await element.type(char, { 
        delay: Math.random() * 120 + 80 // 80-200ms between chars
      });
      
      // Occasional longer pauses
      if (Math.random() < 0.15) {
        await this.humanDelay(200, 600);
      }
    }
  }

  async humanDelay(min, max) {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    console.log(`⏱️ Human delay: ${delay}ms`);
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  async takeDebugScreenshot(name) {
    try {
      const filename = `debug-${name}-${Date.now()}.png`;
      await this.page.screenshot({ path: filename, fullPage: true });
      console.log(`📸 Debug screenshot: ${filename}`);
    } catch (error) {
      console.log(`Screenshot error: ${error.message}`);
    }
  }

  async cleanup() {
    try {
      if (this.browser) {
        await this.browser.close();
        console.log('🧹 Browser cleaned up');
      }
    } catch (error) {
      console.log(`Cleanup error: ${error.message}`);
    }
  }
}

// Test function
async function testWithCloudflareBypass() {
  // Example with cookies and proxy
  const options = {
    cookies: process.env.TWITTER_COOKIES,
    proxy: process.env.PROXY_URL, // e.g., 'http://user:pass@proxy:port'
    proxies: [
      // Add your rotating proxies here
    ]
  };
  
  const verifier = new CloudflareBypassCredentialVerifier(options);
  
  const username = process.env.TWITTER_USERNAME;
  const password = process.env.TWITTER_PASSWORD;
  const email = process.env.TWITTER_EMAIL;
  
  if (!username || !password || !email) {
    console.log('❌ Please set TWITTER_USERNAME, TWITTER_PASSWORD, and TWITTER_EMAIL in .env file');
    return;
  }
  
  const result = await verifier.verifyCredentials(username, password, email);
  console.log('Verification result:', result);
  return result;
}

export { CloudflareBypassCredentialVerifier };

if (import.meta.url === `file://${process.argv[1]}`) {
  testWithCloudflareBypass();
} 