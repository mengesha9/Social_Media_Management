import { 
  db, 
  crmContactsTable, 
  crmCompaniesTable,
  eq, 
  ilike, 
  and, 
  or, 
  desc, 
  asc,
  sql,
  type InferSelectModel 
} from "@squib/db";

export type CRMContact = InferSelectModel<typeof crmContactsTable> & {
  company?: InferSelectModel<typeof crmCompaniesTable> | null;
};

export interface CRMContactsFilters {
  search?: string;
  lifecycleStage?: string;
  leadSource?: string;
  companyId?: string;
}

export interface CRMContactsPagination {
  page?: number;
  limit?: number;
  sortBy?: "createdAt" | "updatedAt" | "firstName" | "lastName" | "lifecycleStage";
  sortOrder?: "asc" | "desc";
}

export async function getCRMContacts(
  filters: CRMContactsFilters = {},
  pagination: CRMContactsPagination = {}
): Promise<{ data: CRMContact[] | null; error: string | null; total: number }> {
  try {
    const {
      search,
      lifecycleStage,
      leadSource,
      companyId,
    } = filters;

    const {
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = pagination;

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
      conditions.push(eq(crmContactsTable.lifecycleStage, lifecycleStage as any));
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

    return {
      data: contacts,
      error: null,
      total,
    };

  } catch (error) {
    console.error("Error fetching CRM contacts:", error);
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch contacts",
      total: 0,
    };
  }
} 