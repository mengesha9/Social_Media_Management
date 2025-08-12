import { NextRequest, NextResponse } from "next/server";
import { 
  getContactLifecycleHistory, 
  getContactsLifecycleHistory, 
  getLifecycleFunnelData 
} from "@/fetches/crm/getContactLifecycleHistory";
import logger from "@squib/logger";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const contactId = searchParams.get('contactId');
    const action = searchParams.get('action') || 'list';
    
    if (action === 'single' && contactId) {
      // Get history for a specific contact
      const result = await getContactLifecycleHistory(contactId);
      
      if (result.error) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      
      return NextResponse.json({ success: true, data: result.data });
    }
    
    if (action === 'funnel') {
      // Get funnel conversion data
      const result = await getLifecycleFunnelData();
      
      if (result.error) {
        return NextResponse.json({ error: result.error }, { status: 500 });
      }
      
      return NextResponse.json({ success: true, data: result.data });
    }
    
    // Default: Get lifecycle history for multiple contacts
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');
    const stage = searchParams.get('stage') || undefined;
    
    const result = await getContactsLifecycleHistory({
      limit,
      offset,
      stage,
    });
    
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }
    
    return NextResponse.json({ 
      success: true, 
      data: result.data,
      total: result.total,
      pagination: {
        limit,
        offset,
      }
    });
    
  } catch (error) {
    logger.error('[GET /api/admin/crm/lifecycle-history] API error', { error });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
} 