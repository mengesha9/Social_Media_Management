import puppeteer from 'puppeteer-extra';
import { Browser, Page, ElementHandle } from 'puppeteer';

// Type definitions
interface VerificationOptions {
  cookies?: string | Cookie[];
  proxy?: string;
  userAgent?: string;
  proxies?: string[];
}

interface VerificationResult {
  code: number; // 0 = success, 1 = failure/error
  valid: boolean | null;
  message: string;
  error?: string;
}

interface BrowserFingerprint {
  screen: { width: number; height: number };
  userAgent: string;
}

interface Cookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  httpOnly: boolean;
  secure: boolean;
  sameSite: string;
}

// Extend Window interface for browser modifications
declare global {
  interface Window {
    chrome?: {
      runtime: any;
      app: any;
      csi: any;
      loadTimes: () => any;
    };
    cdc_adoQpoasnfa76pfcZLmcfl_Array?: any;
    cdc_adoQpoasnfa76pfcZLmcfl_Promise?: any;
    cdc_adoQpoasnfa76pfcZLmcfl_Symbol?: any;
  }
}

/**
 * Verify Twitter credentials with advanced Cloudflare bypass capabilities
 * @param username - Twitter username
 * @param password - Twitter password  
 * @param email - Twitter email
 * @param options - Optional configuration
 * @returns Verification result with valid, message, and optional error properties
 */
export async function verifyTwitterCredentials(
  username: string, 
  password: string, 
  email: string, 
  options: VerificationOptions = {}
): Promise<VerificationResult> {
  
  // Initialize state variables
  let browser: Browser | null = null;
  let page: Page | null = null;
  const cookies = options.cookies;
  let currentProxy = options.proxy;
  const userAgent = options.userAgent;
  const sessionId = Math.random().toString(36).substring(7);
  const proxies = options.proxies || [];
  let currentProxyIndex = 0;

  /**
   * Generate realistic browser fingerprint
   */
  function generateFingerprint(): BrowserFingerprint {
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
    const userAgentString = userAgents[Math.floor(Math.random() * userAgents.length)];
    
    return { screen, userAgent: userAgentString };
  }

  /**
   * Parse cookies from string format
   */
  function parseCookies(cookieString: string): Cookie[] {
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
    }).filter(Boolean) as Cookie[];
  }

  /**
   * Get next proxy in rotation
   */
  function getNextProxy(): string | null {
    if (!proxies.length) return null;
    
    const proxyUrl = proxies[currentProxyIndex];
    currentProxyIndex = (currentProxyIndex + 1) % proxies.length;
    return proxyUrl;
  }

  /**
   * Human-like delay - OPTIMIZED for speed while maintaining stealth
   */
  async function humanDelay(min: number, max: number): Promise<void> {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    console.log(`⏱️ Human delay: ${delay}ms`);
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  /**
   * Take debug 
   */

  /**
   * Clean up browser resources
   */
  async function cleanup(): Promise<void> {
    try {
      if (browser) {
        await browser.close();
        console.log('🧹 Browser cleaned up');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.log(`Cleanup error: ${errorMessage}`);
    }
  }

  /**
   * Create stealth browser instance with anti-detection measures
   */
  async function createStealthBrowser(): Promise<Page> {
    const fingerprint = generateFingerprint();
    const proxyUrl = currentProxy || getNextProxy();
    
    console.log(`🎭 Creating stealth browser (Session: ${sessionId})...`);
    if (proxyUrl) console.log(`🌐 Using proxy: ${proxyUrl.replace(/\/\/.*:.*@/, '//***:***@')}`);

    const browserArgs = [
      '--no-sandbox',
      '--disable-setuid-sandbox', 
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor',
      '--disable-blink-features=AutomationControlled',
      '--disable-background-networking',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-extensions',
      '--disable-hang-monitor',
      '--disable-ipc-flooding-protection',
      '--disable-popup-blocking',
      '--disable-sync',
      '--disable-translate',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--mute-audio',
      `--window-size=${fingerprint.screen.width},${fingerprint.screen.height}`,
      // Comprehensive SSL/TLS fixes for EPROTO errors
      '--ignore-ssl-errors=true',
      '--ignore-certificate-errors',
      '--ignore-certificate-errors-spki-list',
      '--allow-running-insecure-content',
      '--ssl-version-fallback-min=tls1',
      '--ssl-key-log-file=/dev/null', // Disable SSL key logging
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor',
      '--ignore-urlfetcher-cert-requests',
      '--disable-bundled-ppapi-flash',
      '--disable-ipc-flooding-protection',
      '--enable-features=NetworkService',
      '--force-fieldtrials=NetworkService/Enabled',
      // Additional SSL protocol handling
      '--ssl-version-max=tls1.3',
      '--ssl-version-min=tls1.0',
      '--enable-quic',
      '--enable-tcp-fast-open',
      '--max-ssl-cert-verification-depth=0',
      '--disable-dev-shm-usage',
      '--no-zygote'
    ];

    // Add proxy if available
    if (proxyUrl) {
      console.log(`🌐 Adding proxy configuration: ${proxyUrl.replace(/\/\/.*:.*@/, '//***:***@')}`);
      browserArgs.push(`--proxy-server=${proxyUrl}`);
      // Additional proxy-related SSL handling
      browserArgs.push('--proxy-bypass-list=<-loopback>');
      browserArgs.push('--host-resolver-rules=MAP * 0.0.0.0 , EXCLUDE localhost');
    } else {
      console.log('🔄 No proxy configured - using direct connection');
    }

    // Determine Chrome executable path for different environments
    let executablePath: string | undefined;
    
    // Check if running in Docker/Linux environment
    if (process.platform === 'linux') {
      // Try common Chrome paths in Docker
      const commonPaths = [
        '/usr/bin/google-chrome-stable',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium-browser',
        '/usr/bin/chromium'
      ];
      
      const fs = await import('fs');
      for (const path of commonPaths) {
        if (fs.existsSync(path)) {
          executablePath = path;
          console.log(`🔍 Found Chrome at: ${path}`);
          break;
        }
      }
      
      if (!executablePath) {
        console.log('⚠️ Chrome not found in common paths, letting Puppeteer handle it');
      }
    }

    try {
      browser = await puppeteer.launch({
        headless: true, // Always headless for Docker
        args: browserArgs,
        ignoreDefaultArgs: ['--enable-automation'],
        defaultViewport: { 
          width: fingerprint.screen.width, 
          height: fingerprint.screen.height 
        },
        timeout: 30000,
        executablePath: executablePath
      });

      console.log('✅ Browser launched successfully');
    } catch (error) {
      console.error('❌ Browser launch failed:', error);
      
      // Try fallback without executable path
      if (executablePath) {
        console.log('🔄 Retrying without explicit executable path...');
        try {
          browser = await puppeteer.launch({
            headless: true,
            args: browserArgs,
            ignoreDefaultArgs: ['--enable-automation'],
            defaultViewport: { 
              width: fingerprint.screen.width, 
              height: fingerprint.screen.height 
            },
            timeout: 30000
            // No executablePath - let Puppeteer find it
          });
          console.log('✅ Browser launched successfully on retry');
        } catch (retryError) {
          console.error('❌ Browser launch failed on retry:', retryError);
          throw retryError;
        }
      } else {
        throw error;
      }
    }

    page = await browser.newPage();

    // Set longer timeouts for network operations - OPTIMIZED
    page.setDefaultTimeout(30000); // Reduced from 60000
    page.setDefaultNavigationTimeout(30000); // Reduced from 60000

    // Set user agent
    await page.setUserAgent(fingerprint.userAgent);

    // Set realistic headers
    await page.setExtraHTTPHeaders({
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Encoding': 'gzip, deflate, br',
      'Accept-Language': 'en-US,en;q=0.9',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
      'sec-ch-ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Linux"', // Updated for Docker
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate', 
      'Sec-Fetch-Site': 'none',
      'Sec-Fetch-User': '?1',
      'Upgrade-Insecure-Requests': '1',
      'DNT': '1'
    });

    // Advanced anti-detection
    await page.evaluateOnNewDocument(() => {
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
      (window as any).chrome = {
        runtime: {},
        app: {},
        csi: {},
        loadTimes: () => ({})
      };

      // Remove automation traces
      delete (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Array;
      delete (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Promise;
      delete (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Symbol;

      // Override Date to appear more human
      const originalDate = Date;
      (Date as any) = new Proxy(Date, {
        construct(target: any, args: any[]) {
          if (args.length === 0) {
            return new originalDate();
          }
          return Reflect.construct(originalDate, args);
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
    if (cookies) {
      console.log('🍪 Setting session cookies...');
      try {
        const cookieArray = typeof cookies === 'string' ? 
          parseCookies(cookies) : cookies;
        
        if (cookieArray.length > 0) {
          await page.setCookie(...(cookieArray as any));
          console.log(`✅ Set ${cookieArray.length} cookies`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.log(`⚠️ Cookie error: ${errorMessage}`);
      }
    }

    return page;
  }

  /**
   * Wait for Cloudflare challenge completion - OPTIMIZED
   */
  async function waitForCloudflareCompletion(timeout: number = 10000): Promise<boolean> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        await humanDelay(1000, 1500); // Reduced from 2000-3000
        
        if (!page) return false;
        
        const content = await page.content();
        const title = await page.title();
        
        if (!content.includes('Cloudflare') && 
            !content.includes('cf-browser-verification') &&
            !title.includes('Just a moment')) {
          return true;
        }
        
        // Look for and interact with Cloudflare elements if needed
        const verifyButton = await page.$('#challenge-stage button, .cf-button, [data-testid="cf-chl-continue"]');
        if (verifyButton) {
          console.log('🔘 Found Cloudflare verify button, clicking...');
          await verifyButton.click();
          await humanDelay(2000, 3000); // Reduced from 3000-5000
        }
        
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.log(`Cloudflare wait error: ${errorMessage}`);
      }
    }
    
    return false;
  }

  /**
   * Navigate with retry logic and Cloudflare detection - OPTIMIZED
   */
  async function navigateWithRetry(url: string, maxRetries: number = 3): Promise<boolean> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`🌐 Navigation attempt ${attempt}/${maxRetries} to ${url}...`);
        
        if (!page) return false;
        
        // Reduced delay before navigation
        await humanDelay(800, 1500); // Reduced from 2000-4000
        
        await page.goto(url, {
          waitUntil: 'domcontentloaded',
          timeout: 30000 // Reduced from 60000
        });

        // Reduced wait for potential Cloudflare challenge
        await humanDelay(1500, 2500); // Reduced from 3000-6000

        const content = await page.content();
        const title = await page.title();

        // Check for Cloudflare
        if (content.includes('Cloudflare') || 
            content.includes('cf-browser-verification') ||
            title.includes('Just a moment') ||
            content.includes('checking your browser')) {
          
          console.log(`⚠️ Cloudflare detected on attempt ${attempt}`);
          
          if (attempt < maxRetries) {
            console.log('🔄 Waiting for Cloudflare challenge to complete...');
            
            // Reduced Cloudflare wait time
            await waitForCloudflareCompletion();
            
            const newContent = await page.content();
            if (!newContent.includes('Cloudflare') && !newContent.includes('cf-browser-verification')) {
              console.log('✅ Cloudflare challenge passed!');
              return true;
            }
            
            // If still blocked, try with new proxy/session
            console.log('🔄 Still blocked, trying new session...');
            await cleanup();
            await createStealthBrowser();
            continue;
          }
        } else {
          console.log('✅ Navigation successful!');
          return true;
        }
        
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.log(`❌ Navigation attempt ${attempt} failed: ${errorMessage}`);
        
        // Check for SSL/TLS errors specifically
        if (errorMessage.includes('EPROTO') || 
            errorMessage.includes('SSL') || 
            errorMessage.includes('TLS') ||
            errorMessage.includes('CERT') ||
            errorMessage.includes('certificate') ||
            errorMessage.includes('WRONG_VERSION_NUMBER')) {
          console.log('🔒 SSL/TLS error detected - this may be due to proxy or network configuration');
          
          // If using proxy and SSL error occurs, try without proxy
          if (currentProxy || getNextProxy()) {
            console.log('🔄 Retrying without proxy due to SSL issues...');
            await cleanup();
            // Temporarily disable proxy for next attempt
            const originalProxy = currentProxy;
            currentProxy = undefined; 
            await createStealthBrowser();
            currentProxy = originalProxy; // Restore original proxy setting
            continue;
          }
        }
        
        if (attempt < maxRetries) {
          await humanDelay(2000, 4000); // Reduced from 5000-10000
        }
      }
    }
    
    return false;
  }

  /**
   * Wait for any of the provided selectors to appear - OPTIMIZED
   */
  async function waitForAnySelector(selectors: string[], timeout: number = 8000): Promise<ElementHandle | null> {
    if (!page) return null;
    
    for (const selector of selectors) {
      try {
        await page.waitForSelector(selector, { timeout: 1500 }); // Reduced from 2000
        const element = await page.$(selector);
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

  /**
   * Type text in field with human-like delays - OPTIMIZED
   */
  async function humanTypeInField(element: ElementHandle, text: string): Promise<void> {
    // Click and select all first
    await element.click({ clickCount: 3 });
    await humanDelay(100, 300); // Reduced from 200-500
    
    // Type with human-like delays but faster
    for (let char of text) {
      await element.type(char, { 
        delay: Math.random() * 80 + 40 // Reduced from 80-200ms to 40-120ms
      });
      
      // Occasional longer pauses - reduced frequency
      if (Math.random() < 0.08) { // Reduced from 0.15
        await humanDelay(100, 300); // Reduced from 200-600
      }
    }
  }

  // Main verification logic
  try {
    console.log('🔐 Starting advanced credential verification...');
    
    // Create stealth browser
    await createStealthBrowser();
    
    // Navigate with retry logic
    const navSuccess = await navigateWithRetry('https://x.com/i/flow/login');
    if (!navSuccess) {
      await cleanup();
      return {
        code: 1,
        valid: null,
        message: 'Failed to bypass Cloudflare protection',
        error: 'CLOUDFLARE_BLOCK'
      };
    }

    if (!page) {
      await cleanup();
      return {
        code: 1,
        valid: null,
        message: 'Browser page not available',
        error: 'PAGE_NOT_AVAILABLE'
      };
    }

    // STEP 1: Enter email/username
    console.log('👤 Step 1: Entering email/username...');
    
    await humanDelay(1000, 2000); // Reduced from 2000-4000
    
    const usernameSelectors = [
      'input[autocomplete="username"]',
      'input[name="text"]', 
      'input[placeholder*="phone"]',
      'input[placeholder*="email"]',
      'input[placeholder*="username"]',
      'input[data-testid="ocfEnterTextTextInput"]'
    ];
    
    const usernameField = await waitForAnySelector(usernameSelectors, 12000); // Reduced from 15000
    if (!usernameField) {
      console.log('❌ Username field not found');
      await cleanup();
      return {
        code: 1,
        valid: null,
        message: 'Could not find username field',
        error: 'USERNAME_FIELD_NOT_FOUND'
      }
      };

    await humanTypeInField(usernameField, username);
    await humanDelay(500, 1000); // Reduced from 1000-2000
    
    if (!page) {
      await cleanup();
      return {
        code: 1,
        valid: null,
        message: 'Page not available after username entry',
        error: 'PAGE_NOT_AVAILABLE'
      };
    }
    
    await (page as Page).keyboard.press('Enter');
    await humanDelay(1500, 2500); // Reduced from 3000-5000

    // STEP 2: Handle unusual activity if present
    if (!page) {
      await cleanup();
      return {
        code: 1,
        valid: null,
        message: 'Page not available for content check',
        error: 'PAGE_NOT_AVAILABLE'
      };
    }
    
    const currentContent = await (page as Page).content();
    if (currentContent.includes('unusual login activity') || 
        currentContent.includes('Enter your phone number or username')) {
      
      console.log('⚠️ Step 2: Unusual activity detected...');
      
      const phoneSelectors = [
        'input[placeholder*="Phone"]',
        'input[placeholder*="username"]',
        'input[name="text"]'
      ];
      
      const phoneField = await waitForAnySelector(phoneSelectors, 8000); // Reduced from 10000
      if (phoneField && page) {
        await humanTypeInField(phoneField, email);
        await humanDelay(500, 1000); // Reduced from 1000-2000
        await (page as Page).keyboard.press('Enter');
        await humanDelay(1500, 2500); // Reduced from 3000-5000
      }
    }

    // STEP 3: Enter password
    console.log('🔑 Step 3: Entering password...');
    
    const passwordSelectors = [
      'input[name="password"]',
      'input[type="password"]',
      'input[autocomplete="current-password"]'
    ];
    
    const passwordField = await waitForAnySelector(passwordSelectors, 12000); // Reduced from 15000
    if (!passwordField) {
      console.log('❌ Password field not found');
      return {
        code: 1,
        valid: null,
        message: 'Could not find password field',
        error: 'PASSWORD_FIELD_NOT_FOUND'
      };
    }

    await humanTypeInField(passwordField, password);
    await humanDelay(500, 1000); // Reduced from 1000-2000
    
    if (!page) {
      await cleanup();
      return {
        code: 1,
        valid: null,
        message: 'Page not available for password submission',
        error: 'PAGE_NOT_AVAILABLE'
      };
    }
    
    await (page as Page).keyboard.press('Enter');
    await humanDelay(2000, 3500); // SIGNIFICANTLY reduced from 5000-8000

    // STEP 4: Check result
    console.log('✅ Checking login result...');
    
    if (!page) {
      await cleanup();
      return {
        code: 1,
        valid: null,
        message: 'Page not available for result check',
        error: 'PAGE_NOT_AVAILABLE'
      };
    }
    
    const finalUrl = (page as Page).url();
    const finalContent = await (page as Page).content();
    
    // Success indicator - specifically check for home URL
    if (finalUrl === 'https://x.com/home') {
      console.log('✅ Login successful!');
      await cleanup();
      return {
        code: 0,
        valid: true,
        message: 'Credentials verified successfully - logged into Twitter home page'
      };
    }
    
    // Additional success indicators as fallback
    else if (finalUrl.includes('/home') || 
        finalUrl.includes('/following') ||
        finalContent.includes('Home timeline') ||
        finalContent.includes("What's happening")) {
      
      console.log('✅ Login successful (fallback detection)!');
      await cleanup();
      return {
        code: 0,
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
      await cleanup();
      return {
        code: 1,
        valid: false,
        message: 'Invalid username, password, or email'
      };
    }
    
    // Account issues
    else if (finalContent.includes('suspended') ||
             finalContent.includes('locked') ||
             finalContent.includes('restricted')) {
      
      console.log('⚠️ Account suspended/locked');
      await cleanup();
      return {
        code: 1,
        valid: null,
        message: 'Account appears to be suspended or locked',
        error: 'ACCOUNT_SUSPENDED'
      };
    }
    
    // Unknown state - treat as failure
    else {
      console.log('⚠️ Unknown login state - treating as failure');
      console.log(`Current URL: ${finalUrl}`);
      return {
        code: 1,
        valid: null,
        message: 'Unable to determine login status',
        error: 'UNCLEAR_RESPONSE'
      };
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.log(`❌ Verification failed: ${errorMessage}`);
    await cleanup();
    return {
      code: 1,
      valid: null,
      message: 'Verification failed due to technical error',
      error: errorMessage
    };
  }
}

// Test function to run when file is executed directly
async function runTest(): Promise<void> {
  console.log('🚀 Starting Twitter Login Authentication Test');
  console.log('=====================================');
  
  const username = process.env.TWITTER_USERNAME;
  const password = process.env.TWITTER_PASSWORD;
  const email = process.env.TWITTER_EMAIL;
  
  if (!username || !password || !email) {
    console.log('❌ Missing required environment variables:');
    console.log('   TWITTER_USERNAME, TWITTER_PASSWORD, TWITTER_EMAIL');
    console.log('');
    console.log('💡 To test with your credentials, set these environment variables:');
    console.log('   export TWITTER_USERNAME="your_username"');
    console.log('   export TWITTER_PASSWORD="your_password"');
    console.log('   export TWITTER_EMAIL="your_email"');
    console.log('');
    console.log('🔧 Running demo mode with test configuration...');
    
    // Demo mode - just show the browser starting up
    const options: VerificationOptions = {
      cookies: process.env.TWITTER_COOKIES,
      proxy: process.env.PROXY_URL,
      proxies: []
    };
    
    console.log('🎭 Testing browser creation...');
    
    try {
      const result = await verifyTwitterCredentials('demo_user', 'demo_pass', 'demo@email.com', options);
      console.log('📊 Demo result:', result);
      console.log(`Exit code: ${result.code}`);
      process.exit(result.code);
    } catch (error) {
      console.error('❌ Demo failed:', error instanceof Error ? error.message : 'Unknown error');
      process.exit(1);
    }
    
    return;
  }
  
  console.log('🔐 Running credential verification with provided credentials...');
  console.log(`👤 Username: ${username}`);
  console.log(`📧 Email: ${email}`);
  console.log(`🔑 Password: ${'*'.repeat(password.length)}`);
  console.log('');
  
  const options: VerificationOptions = {
    cookies: process.env.TWITTER_COOKIES,
    proxy: process.env.PROXY_URL,
    proxies: process.env.PROXY_LIST ? process.env.PROXY_LIST.split(',') : []
  };
  
  if (options.cookies) {
    console.log('🍪 Using provided cookies for session');
  }
  
  if (options.proxy) {
    console.log('🌐 Using proxy:', options.proxy.replace(/\/\/.*:.*@/, '//***:***@'));
  }
  
  if (options.proxies && options.proxies.length > 0) {
    console.log(`🔄 Proxy rotation enabled with ${options.proxies.length} proxies`);
  }
  
  console.log('');
  console.log('🚀 Starting verification process...');
  
  try {
    const result = await verifyTwitterCredentials(username, password, email, options);
    
    console.log('');
    console.log('📊 VERIFICATION RESULT:');
    console.log('======================');
    console.log(`🔢 Code: ${result.code}`);
    console.log(`✅ Valid: ${result.valid}`);
    console.log(`💬 Message: ${result.message}`);
    
    if (result.error) {
      console.log(`❌ Error: ${result.error}`);
    }
    
    if (result.code === 0) {
      console.log('🎉 SUCCESS: Credentials are valid!');
      process.exit(0);
    } else {
      console.log('❌ FAILURE: Verification failed');
      process.exit(1);
    }
    
  } catch (error) {
    console.error('');
    console.error('💥 FATAL ERROR:');
    console.error('===============');
    console.error(error instanceof Error ? error.message : 'Unknown error');
    console.error('');
    if (error instanceof Error && error.stack) {
      console.error('Stack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  }
}

// Check if this file is being run directly (ES module environment check)
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('🎯 Twitter Login Authentication Tool');
  console.log('===================================');
  console.log('');
  
  runTest().catch(error => {
    console.error('💥 Test execution failed:', error instanceof Error ? error.message : 'Unknown error');
    process.exit(1);
  });
} 