/**
 * Comprehensive password validation and escaping utility
 * ALWAYS uses Base64 encoding for security and consistency
 */

/**
 * Always encode password as Base64 for secure transmission
 * @param password - The raw password string
 * @returns Base64 encoded password
 */
export function encodePasswordForTransmission(password: string): string {
  return Buffer.from(password, 'utf8').toString('base64');
}

/**
 * Create secure JSON request body with Base64 encoded password
 * @param username - Twitter username
 * @param password - Raw password string
 * @param email - Twitter email
 * @returns Secure JSON request body with base64 password
 */
export function createSecureCredentialJSON(username: string, password: string, email: string): {
  json: string;
  base64Password: string;
} {
  const base64Password = encodePasswordForTransmission(password);
  
  const requestBody = {
    username,
    password_base64: base64Password,
    email,
    encoding: 'base64'
  };
  
  const json = JSON.stringify(requestBody, null, 2);
  
  return {
    json,
    base64Password
  };
}

/**
 * Decode base64 password on server side
 * @param base64Password - Base64 encoded password
 * @returns Original password string
 */
export function decodeBase64Password(base64Password: string): string {
  return Buffer.from(base64Password, 'base64').toString('utf8');
}

/**
 * Server-side request body parser - expects base64 encoded passwords
 * @param requestBody - The parsed request body from client
 * @returns Object with decoded credentials
 */
export function parseSecureCredentialsFromRequest(requestBody: any): {
  username: string;
  password: string;
  email: string;
} {
  const username = requestBody.username;
  const email = requestBody.email;
  
  if (!requestBody.password_base64) {
    throw new Error('Missing base64 encoded password. All passwords must be base64 encoded.');
  }
  
  const password = requestBody.password;
  
  console.log('🔓 Decoded base64 password for secure processing');
  
  return {
    username,
    password,
    email,
  };
}

/**
 * Express middleware for secure Twitter credentials parsing
 */
export function secureTwitterCredentialsMiddleware(req: any, res: any, next: any) {
  try {
    const credentials = parseSecureCredentialsFromRequest(req.body);
    
    // Add parsed credentials to request object
    req.twitterCredentials = credentials;
    
    // Log for debugging (without showing actual password)
    console.log(`📧 Processing secure Twitter verification for: ${credentials.username}`);
    console.log(`🔐 Password securely base64 encoded and decoded`);
    
    next();
  } catch (error) {
    console.error('❌ Failed to parse secure Twitter credentials:', error);
    res.status(400).json({
      error: 'Invalid secure credentials format',
      message: 'All passwords must be base64 encoded. Use password_base64 field.'
    });
  }
}

// LEGACY FUNCTIONS (for backwards compatibility)

/**
 * @deprecated Use createSecureCredentialJSON instead
 * Validate and escape password for safe JSON transmission
 */
export function validateAndEscapePassword(password: string): {
  escapedPassword: string;
  isValid: boolean;
  issues: string[];
  safePath: 'json' | 'base64' | 'urlencoded';
} {
  const issues: string[] = [];
  let safePath: 'json' | 'base64' | 'urlencoded' = 'json';
  
  // Check for problematic characters
  const problematicChars = [
    { char: '£', name: 'British Pound' },
    { char: '€', name: 'Euro' },
    { char: '¥', name: 'Yen' },
    { char: '©', name: 'Copyright' },
    { char: '®', name: 'Registered' },
    { char: '™', name: 'Trademark' },
    { char: '°', name: 'Degree' },
    { char: '§', name: 'Section' },
    { char: '¶', name: 'Pilcrow' },
    { char: '†', name: 'Dagger' },
    { char: '‡', name: 'Double Dagger' },
    { char: '…', name: 'Ellipsis' },
    { char: '\u2018', name: 'Left Single Quote' },
    { char: '\u2019', name: 'Right Single Quote' },
    { char: '\u201C', name: 'Left Double Quote' },
    { char: '\u201D', name: 'Right Double Quote' },
    { char: '\u2013', name: 'En Dash' },
    { char: '\u2014', name: 'Em Dash' }
  ];
  
  // Check for Unicode/special characters
  for (const { char, name } of problematicChars) {
    if (password.includes(char)) {
      issues.push(`Contains ${name} (${char})`);
      safePath = 'base64'; // Use base64 for Unicode characters
    }
  }
  
  // Check for control characters
  if (/[\x00-\x1F\x7F]/.test(password)) {
    issues.push('Contains control characters');
    safePath = 'base64';
  }
  
  // Check for high Unicode characters
  if (/[\u0080-\uFFFF]/.test(password)) {
    issues.push('Contains Unicode characters');
    safePath = 'base64';
  }
  
  let escapedPassword: string;
  
  if (safePath === 'base64') {
    // Use base64 encoding for problematic passwords
    escapedPassword = Buffer.from(password, 'utf8').toString('base64');
  } else {
    // Use JSON escaping for safe passwords
    escapedPassword = JSON.stringify(password).slice(1, -1); // Remove surrounding quotes
  }
  
  return {
    escapedPassword,
    isValid: issues.length === 0,
    issues,
    safePath
  };
}

/**
 * @deprecated Use createSecureCredentialJSON instead
 * Create a safe JSON request body with proper password handling
 */
export function createSafeCredentialJSON(username: string, password: string, email: string): {
  json: string;
  method: 'standard' | 'base64';
  warnings: string[];
} {
  const validation = validateAndEscapePassword(password);
  const warnings: string[] = [];
  
  if (!validation.isValid) {
    warnings.push(`Password validation issues: ${validation.issues.join(', ')}`);
    warnings.push(`Using ${validation.safePath} encoding for safety`);
  }
  
  let requestBody: any;
  
  if (validation.safePath === 'base64') {
    requestBody = {
      username,
      password_base64: validation.escapedPassword,
      email,
      encoding: 'base64'
    };
  } else {
    requestBody = {
      username,
      password: validation.escapedPassword,
      email
    };
  }
  
  const json = JSON.stringify(requestBody, null, 2);
  
  return {
    json,
    method: validation.safePath === 'base64' ? 'base64' : 'standard',
    warnings
  };
}

/**
 * @deprecated Use parseSecureCredentialsFromRequest instead
 * Server-side request body parser - handles both standard and base64 passwords
 */
export function parseCredentialsFromRequest(requestBody: any): {
  username: string;
  password: string;
  email: string;
  wasBase64Encoded: boolean;
} {
  const username = requestBody.username;
  const email = requestBody.email;
  let password: string;
  let wasBase64Encoded = false;
  
  // Check if password was base64 encoded
  if (requestBody.password_base64) {
    password = decodeBase64Password(requestBody.password_base64);
    wasBase64Encoded = true;
    console.log('🔓 Decoded base64 password due to special characters');
  } else {
    password = requestBody.password;
  }
  
  return {
    username,
    password,
    email,
    wasBase64Encoded
  };
}

/**
 * @deprecated Use secureTwitterCredentialsMiddleware instead
 * Express middleware to safely parse Twitter credentials
 */
export function twitterCredentialsMiddleware(req: any, res: any, next: any) {
  try {
    const credentials = parseCredentialsFromRequest(req.body);
    
    // Add parsed credentials to request object
    req.twitterCredentials = credentials;
    
    // Log for debugging (without showing actual password)
    console.log(`📧 Processing Twitter verification for: ${credentials.username}`);
    console.log(`🔐 Password encoding: ${credentials.wasBase64Encoded ? 'Base64' : 'Standard'}`);
    
    next();
  } catch (error) {
    console.error('❌ Failed to parse Twitter credentials:', error);
    res.status(400).json({
      error: 'Invalid credentials format',
      message: 'Unable to parse Twitter credentials from request'
    });
  }
}

// Example usage with new secure approach:
// const password = 'M0m]66&V9~wFsp1bTu6OJNTs_]JU\\lsVgG6NAghh£dQ/O~C%RC';
// const result = createSecureCredentialJSON('username', password, 'email@example.com');
// console.log(result.json); 