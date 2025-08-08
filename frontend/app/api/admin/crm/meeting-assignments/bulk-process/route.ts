import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    // Get session for agent-api authentication
    const supabase = await createClient();
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Forward to agent-api which will proxy to express-api
    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL;
    if (!agentApiUrl) {
      return NextResponse.json(
        { success: false, error: "Server configuration error" },
        { status: 500 }
      );
    }

    const body = await request.json();
      
    const response = await fetch(
      `${agentApiUrl}/crm/meeting-assignments/bulk-process`,
      {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(body),
      }
    );

    // Try to parse as JSON, but handle non-JSON responses
    let data
    const contentType = response.headers.get('content-type')
    if (contentType && contentType.includes('application/json')) {
      data = await response.json()
    } else {
      // If not JSON, read as text and wrap in an error object
      const text = await response.text()
      console.error('Non-JSON response from agent-api:', text)
      data = { 
        success: false, 
        error: 'Invalid response from server', 
        details: text 
      }
    }

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Error bulk processing meetings:", error);
    return NextResponse.json(
      { success: false, error: "Failed to bulk process meetings" },
      { status: 500 }
    );
  }
}