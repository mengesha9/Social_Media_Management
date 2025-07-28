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
import checkIsAdmin from "@/fetches/checkIsAdmin";

export async function GET(request: NextRequest) {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
      return NextResponse.json(
        { 
          success: false, 
          error: "Unauthorized - Admin access required",
          data: null,
          total: 0,
        },
        { status: 403 }
      );
    }
    const { searchParams } = new URL(request.url);
    
    // Check if this is a unified search request
    const unifiedQuery = searchParams.get("q");
    if (unifiedQuery) {
      const limit = searchParams.get("limit") || "20";
      
      // Forward to express-api for unified search across all contact types
      const expressApiUrl = process.env.EXPRESS_API_URL || 'http://localhost:8081';
      const apiResponse = await fetch(
        `${expressApiUrl}/crm/contacts/search?q=${encodeURIComponent(unifiedQuery)}&limit=${limit}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!apiResponse.ok) {
        const errorData = await apiResponse.json().catch(() => ({}));
        return NextResponse.json(
          { 
            success: false, 
            message: errorData.message || `API error: ${apiResponse.status}` 
          },
          { status: apiResponse.status }
        );
      }

      const data = await apiResponse.json();
      return NextResponse.json(data);
    }
    
    // Parse filters for regular CRM contact listing
    const search = searchParams.get("search") || undefined;
    const lifecycleStage = searchParams.get("lifecycleStage") || undefined;
    const leadSource = searchParams.get("leadSource") || undefined;
    const companyId = searchParams.get("companyId") || undefined;
    
    // Parse pagination
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";

    const offset = (page - 1) * limit;

    // Build where conditions
    const conditions = [];

    if (search) {
      conditions.push(
        or(
          ilike(crmContactsTable.firstName, `%${search}%`),
          ilike(crmContactsTable.lastName, `%${search}%`),
          ilike(crmContactsTable.email, `%${search}%`)
        )
      );
    }

    if (lifecycleStage) {
      conditions.push(eq(crmContactsTable.lifecycleStage, lifecycleStage as "lead" | "customer" | "other" | "future" | "demo" | "networking" | "internal" | "hiring" | "quickchat" | "discover" | "catchall"));
    }

    if (leadSource) {
      conditions.push(eq(crmContactsTable.leadSource, leadSource));
    }

    if (companyId) {
      conditions.push(eq(crmContactsTable.companyId, companyId));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get total count
    const totalResult = await db
      .select({ count: sql`count(*)` })
      .from(crmContactsTable)
      .where(whereClause);

    const total = Number(totalResult[0]?.count || 0);

    // Get paginated results with company data
    const sortColumn = sortBy === "firstName" ? crmContactsTable.firstName :
                      sortBy === "lastName" ? crmContactsTable.lastName :
                      sortBy === "lifecycleStage" ? crmContactsTable.lifecycleStage :
                      sortBy === "updatedAt" ? crmContactsTable.updatedAt :
                      crmContactsTable.createdAt;

    const orderBy = sortOrder === "asc" ? asc(sortColumn) : desc(sortColumn);

    const contacts = await db.query.crmContactsTable.findMany({
      where: whereClause,
      with: {
        company: true,
      },
      orderBy: [orderBy],
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      data: contacts,
      total,
    });

  } catch (error) {
    console.error("Error fetching CRM contacts:", error);
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to fetch CRM contacts",
        data: null,
        total: 0,
      },
      { status: 500 }
    );
  }
}