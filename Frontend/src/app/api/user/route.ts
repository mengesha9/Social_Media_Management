import { NextResponse } from "next/server";
import { db } from "@/db";
import { usersTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";

// Define the expected request body type
interface UpdateUserRequest {
  name: string;
  email: string;
  country: string;
  shareData: boolean;
}

function getErrorDetails(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
      cause: error.cause,
    };
  }
  return { unknown: error };
}

export async function PUT(request: Request) {

  try {
    const authHeader = request.headers.get('Authorization');

    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: "No authorization header" },
        { status: 401 }
      );
    }

    const token = authHeader.split(' ')[1];
    const supabase = createRouteHandlerClient({ cookies });
    
    // Get authenticated user from session using the token
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
  
    if (authError || !user) {
      return NextResponse.json(
        { error: authError?.message || "Authentication failed" },
        { status: 401 }
      );
    }

    const userId = user.id;


    // Parse the request body
    const body: UpdateUserRequest = await request.json();

   

    try {
      // Update user in the database using Drizzle
      const result = await db.update(usersTable)
        .set({
          fullName: body.name,
          email: body.email
        })
        .where(eq(usersTable.id, userId))
        .returning();

      


      if (!result || result.length === 0) {
        return NextResponse.json(
          { error: "No user found to update" },
          { status: 404 }
        );
      }

      return NextResponse.json({ 
        success: true,
        user: {
          ...result[0],
          id: userId
        }
      });
    } catch (error: unknown) {

      console.error("Full error details:", getErrorDetails(error));
      
      return NextResponse.json(
        { error: "Failed to update user information in database" },
        { status: 500 }
      );
    }
  } catch (error: unknown) {
    console.error("Unexpected error:", error);
    console.error("Full error details:", getErrorDetails(error));

    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 }
    );
  }
} 