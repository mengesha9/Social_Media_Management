import { NextRequest, NextResponse } from "next/server";
import { 
  db, 
  crmContactsTable, 
  eq, 
  ilike, 
  and, 
  or, 
  desc, 
  asc,
  sql
} from "@squib/db";
import { getCRMStats } from "@/fetches/crm/getCRMStats";
import checkIsAdmin from "@/fetches/checkIsAdmin";
import { getUserInfo } from "@/fetches/user/getUserInfo";
import type { CRMContactsResponse, CRMStatsResponse } from "@/types/crm";
import { transformContactsForClient } from "@/lib/crm-utils";
import logger from "@squib/logger";

export async function GET(request: NextRequest) {
  try {
    // Get user info for logging context
    const { data: user } = await getUserInfo().catch(() => ({ data: null }));
    
    // Check if user is admin
    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
      logger.warn("Unauthorized CRM dashboard access attempt", {
        endpoint: "/api/admin/crm/dashboard",
        method: "GET",
        userId: user?.id || "unknown",
        userEmail: user?.email || "unknown",
        timestamp: new Date().toISOString()
      });
      return NextResponse.json(
        { data: null, error: "Unauthorized - Admin access required" },
        { status: 403 }
      );
    }

    // Get query parameters
    const searchParams = request.nextUrl.searchParams;
    const include = searchParams.get('include')?.split(',') || ['contacts', 'stats'];
    const limit = parseInt(searchParams.get('limit') || '20');
    
    // Parse filters for contacts
    const filters = {
      search: searchParams.get('search') || undefined,
      lifecycleStage: searchParams.get('lifecycleStage') || undefined,
      leadSource: searchParams.get('leadSource') || undefined,
      companyId: searchParams.get('companyId') || undefined,
    };

    // Parse pagination for contacts
    const pagination = {
      page: searchParams.get('page') ? parseInt(searchParams.get('page')!) : 1,
      limit,
      sortBy: searchParams.get('sortBy') as "createdAt" | "updatedAt" | "firstName" | "lastName" | "lifecycleStage" || "createdAt",
      sortOrder: searchParams.get('sortOrder') as "asc" | "desc" || "desc",
    };

    // Simple data fetch
    const response: { 
      data: Record<string, unknown>, 
      errors: Record<string, string | null> 
    } = { data: {}, errors: {} };

    // Fetch contacts if requested
    if (include.includes('contacts')) {
      try {
        // Build simple where conditions
        const conditions = [];
        
        if (filters.search) {
          conditions.push(
            or(
              ilike(crmContactsTable.firstName, `%${filters.search}%`),
              ilike(crmContactsTable.lastName, `%${filters.search}%`),
              ilike(crmContactsTable.email, `%${filters.search}%`)
            )
          );
        }

        if (filters.lifecycleStage) {
          conditions.push(eq(crmContactsTable.lifecycleStage, filters.lifecycleStage as any));
        }

        const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
        const offset = ((pagination.page || 1) - 1) * (pagination.limit || 20);

        // Get contacts
        const contacts = await db.query.crmContactsTable.findMany({
          where: whereClause,
          with: { company: true },
          orderBy: [desc(crmContactsTable.createdAt)],
          limit: pagination.limit || 20,
          offset,
        });

        // Get total count
        const totalResult = await db
          .select({ count: sql`count(*)` })
          .from(crmContactsTable)
          .where(whereClause);

        response.data.contacts = transformContactsForClient(contacts);
        response.data.contactsTotal = Number(totalResult[0]?.count || 0);
        response.errors.contacts = null;
      } catch (error) {
        response.data.contacts = null;
        response.data.contactsTotal = 0;
        response.errors.contacts = error instanceof Error ? error.message : 'Failed to fetch contacts';
      }
    }

    // Fetch stats if requested
    if (include.includes('stats')) {
      try {
        const statsResult = await getCRMStats();
        if (statsResult.error) {
          response.errors.stats = statsResult.error;
          response.data.stats = null;
        } else {
          response.data.stats = statsResult.data;
          response.errors.stats = null;
        }
      } catch (error) {
        response.data.stats = null;
        response.errors.stats = error instanceof Error ? error.message : 'Failed to fetch stats';
      }
    }

    return NextResponse.json(response);
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }));
    
    logger.error("Error in CRM dashboard API route", {
      endpoint: "/api/admin/crm/dashboard",
      method: "GET",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    });
    
    return NextResponse.json(
      { data: null, error: "Internal server error" },
      { status: 500 }
    );
  }
} 