import { NextRequest, NextResponse } from "next/server";
import { getCRMContacts } from "@/fetches/crm/getCRMContacts";
import checkIsAdmin from "@/fetches/checkIsAdmin";
import { getUserInfo } from "@/fetches/user/getUserInfo";
import logger from "@squib/logger";

export async function GET(request: NextRequest) {
  try {
    // Get user info for logging
    const { data: user } = await getUserInfo().catch(() => ({ data: null }));
    
    // Check if user is admin
    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
      logger.warn("Unauthorized CRM contacts access attempt", {
        endpoint: "/api/admin/crm/contacts",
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
    
    // Parse filters
    const filters = {
      search: searchParams.get('search') || undefined,
      lifecycleStage: searchParams.get('lifecycleStage') || undefined,
      leadSource: searchParams.get('leadSource') || undefined,
      companyId: searchParams.get('companyId') || undefined,
    };

    // Parse pagination
    const pagination = {
      page: searchParams.get('page') ? parseInt(searchParams.get('page')!) : undefined,
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined,
      sortBy: searchParams.get('sortBy') as "createdAt" | "updatedAt" | "firstName" | "lastName" | "lifecycleStage" || undefined,
      sortOrder: searchParams.get('sortOrder') as "asc" | "desc" || undefined,
    };

    // Fetch CRM contacts
    const result = await getCRMContacts(filters, pagination);

    return NextResponse.json(result);
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }));
    
    logger.error("Error in CRM contacts API route", {
      endpoint: "/api/admin/crm/contacts",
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