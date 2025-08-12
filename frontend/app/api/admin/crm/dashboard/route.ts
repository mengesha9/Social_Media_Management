import { NextRequest, NextResponse } from "next/server";
import { getCRMContacts } from "@/fetches/crm/getCRMContacts";
import { getCRMStats } from "@/fetches/crm/getCRMStats";
import checkIsAdmin from "@/fetches/checkIsAdmin";
import { getUserInfo } from "@/fetches/user/getUserInfo";
import type { CRMContactsResponse, CRMStatsResponse } from "@/types/crm";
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

    // Fetch data in parallel based on what's requested
    const promises: Promise<CRMContactsResponse | CRMStatsResponse>[] = [];
    const promiseNames: string[] = [];

    if (include.includes('contacts')) {
      promises.push(getCRMContacts(filters, pagination));
      promiseNames.push('contacts');
    }

    if (include.includes('stats')) {
      promises.push(getCRMStats());
      promiseNames.push('stats');
    }

    const results = await Promise.all(promises);
    
    // Map results back to their named keys
    const response: { 
      data: Record<string, unknown>, 
      errors: Record<string, string | null> 
    } = { data: {}, errors: {} };
    
    results.forEach((result, index) => {
      const name = promiseNames[index];
      if (result.error) {
        response.errors[name] = result.error;
        response.data[name] = null;
      } else {
        response.data[name] = result.data;
        if (name === 'contacts' && 'total' in result && result.total !== undefined) {
          response.data.contactsTotal = result.total;
        }
      }
    });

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