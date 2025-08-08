import { NextRequest, NextResponse } from "next/server";
import checkIsAdmin from "@/fetches/checkIsAdmin";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Unauthorized - Admin access required"
        },
        { status: 403 }
      );
    }
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get('type');
    const id = searchParams.get('id');

    if (!type || !id) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Both 'type' and 'id' query parameters are required" 
        },
        { status: 400 }
      );
    }

    if (!['crm', 'user', 'inbound'].includes(type)) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Invalid contact type. Must be 'crm', 'user', or 'inbound'" 
        },
        { status: 400 }
      );
    }

    // Get session for agent-api authentication
    const supabase = await createClient();
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // Forward to agent-api which will proxy to express-api
    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL;
    if (!agentApiUrl) {
      return NextResponse.json(
        { success: false, message: "Server configuration error" },
        { status: 500 }
      );
    }

    // Forward the request to express-api with authentication
    const apiResponse = await fetch(
      `${agentApiUrl}/crm/contacts/${type}/${id}/linked`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
      }
    );

    // Try to parse as JSON, but handle non-JSON responses
    let data
    const contentType = apiResponse.headers.get('content-type')
    if (contentType && contentType.includes('application/json')) {
      data = await apiResponse.json()
    } else {
      // If not JSON, read as text and wrap in an error object
      const text = await apiResponse.text()
      console.error('Non-JSON response from agent-api:', text)
      data = { 
        success: false, 
        error: 'Invalid response from server', 
        details: text 
      }
    }

    if (!apiResponse.ok) {
      return NextResponse.json(data, { status: apiResponse.status });
    }

    return NextResponse.json(data);

  } catch (error) {
    console.error('Unified contact view API error:', error);
    return NextResponse.json(
      { 
        success: false, 
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}