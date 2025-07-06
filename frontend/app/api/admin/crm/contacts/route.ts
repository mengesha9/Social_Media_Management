import { NextRequest, NextResponse } from "next/server";
import { getCRMContacts } from "@/fetches/crm/getCRMContacts";
import checkIsAdmin from "@/fetches/checkIsAdmin";

export async function GET(request: NextRequest) {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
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
    console.error("Error in CRM contacts API route:", error);
    return NextResponse.json(
      { data: null, error: "Internal server error" },
      { status: 500 }
    );
  }
} 