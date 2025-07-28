import { NextRequest, NextResponse } from "next/server";
import checkIsAdmin from "@/fetches/checkIsAdmin";

export async function GET(request: NextRequest) {
  console.log('=== LINK HISTORY ROUTE START ===');
  console.log('Request URL:', request.url);
  console.log('Request method:', request.method);
  
  try {
    // Check if user is admin
    console.log('Link history route: Checking admin status...');
    const isAdmin = await checkIsAdmin();
    console.log('Link history route: isAdmin result:', isAdmin);
    if (!isAdmin) {
      console.log('Link history route: User is not admin, returning 403');
      return NextResponse.json(
        { 
          success: false, 
          message: "Unauthorized - Admin access required"
        },
        { status: 403 }
      );
    }
    console.log('Link history route: Admin check passed, proceeding...');

    const searchParams = request.nextUrl.searchParams;
    const limit = searchParams.get('limit') || '50';

    // Forward the request to the express-api
    const expressApiUrl = process.env.EXPRESS_API_URL || 'http://localhost:8081';
    const fullUrl = `${expressApiUrl}/crm/contacts/links/history?limit=${limit}`;
    console.log('Link history route: Forwarding to express API:', fullUrl);
    
    const apiResponse = await fetch(fullUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        
      },
    });

    console.log('Link history route: Express API response status:', apiResponse.status);
    
    const data = await apiResponse.json();
    console.log('Link history route: Express API response data:', data);

    if (!apiResponse.ok) {
      console.log('Link history route: Express API returned error, forwarding response');
      return NextResponse.json(data, { status: apiResponse.status });
    }

    console.log('Link history route: Success, returning data');
    return NextResponse.json(data);

  } catch (error) {
    console.error('Link history API error:', error);
    console.log('Link history route: Caught exception, returning 500');
    return NextResponse.json(
      { 
        success: false, 
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
  
  console.log('=== LINK HISTORY ROUTE END ===');
}