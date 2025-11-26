import type { Request, Response, NextFunction } from "express";
import { createClient } from "@supabase/supabase-js";
import logger from "@squib/logger";

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/**
 * Middleware to validate Supabase JWT tokens
 * Attaches userId, email, and isAdmin to req object
 */
export async function validateSupabaseJWT(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }

  try {
    const token = authHeader.substring(7);
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the JWT token
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      logger.warn("Invalid JWT token", { error: error?.message });
      return res.status(401).json({ error: "Invalid token" });
    }

    // Attach user info to request
    (req as any).userId = user.id;
    (req as any).email = user.email;
    (req as any).isAdmin = user.email?.endsWith("@heysquib.com") ?? false;

    next();
  } catch (error) {
    logger.error("Error validating JWT token", { error });
    return res.status(500).json({ error: "Authentication failed" });
  }
}

/**
 * Middleware to check if user is admin
 * Must be used after validateSupabaseJWT
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!(req as any).isAdmin) {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

/**
 * Middleware to validate internal service requests (sigma-engine, etc.)
 * Checks X-Express-Secret header
 */
export function validateExpressSecret(req: Request, res: Response, next: NextFunction) {
  const secret = req.get("X-Express-Secret");

  if (!secret || secret !== process.env.EXPRESS_SECRET) {
    logger.warn("UNAUTHORIZED SERVICE ACCESS ATTEMPT", {
      timestamp: new Date().toISOString(),
      ip: req.ip,
      method: req.method,
      path: req.path,
      userAgent: req.get("User-Agent"),
    });
    return res.status(403).json({ error: "Forbidden" });
  }

  next();
}

/**
 * Middleware to validate sigma-engine requests
 * Checks X-Sigma-Secret header
 */
export function validateSigmaSecret(req: Request, res: Response, next: NextFunction) {
  const secret = req.get("X-Sigma-Secret");

  if (!secret || secret !== process.env.SIGMA_SECRET) {
    logger.warn("UNAUTHORIZED SIGMA ACCESS ATTEMPT", {
      timestamp: new Date().toISOString(),
      ip: req.ip,
      method: req.method,
      path: req.path,
    });
    return res.status(403).json({ error: "Forbidden" });
  }

  next();
}
