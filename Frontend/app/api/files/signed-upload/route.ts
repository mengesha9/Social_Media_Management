import { createClient } from "@/lib/supabase/server";
import { getUserInfo } from "@/fetches/user/getUserInfo";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs"; // ensure Serverless not Edge

const fileMetaSchema = z.object({
  name: z.string(),
  size: z.number(),
});

export async function POST(req: NextRequest) {
  try {
    const { data: user, error: authError } = await getUserInfo();
    if (authError || !user || !user.business?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const json = await req.json();
    const filesInput = z.array(fileMetaSchema).safeParse(json.files);
    if (!filesInput.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const supabase = await createClient();

    // list existing files to detect duplicates
    const { data: existing } = await supabase.storage
      .from("onboarding-context")
      .list(user.business.id);
    const existingNames = new Set((existing || []).map((f) => f.name.toLowerCase()));

    const signedUrls: { url: string; token: string; path: string; name: string; size: number }[] = [];
    const duplicates: string[] = [];

    for (const f of filesInput.data) {
      if (existingNames.has(f.name.toLowerCase())) {
        duplicates.push(f.name);
        continue;
      }
      const path = `${user.business.id}/${f.name}`;
      const { data, error } = await supabase.storage
        .from("onboarding-context")
        .createSignedUploadUrl(path);
      if (error || !data) {
        return NextResponse.json({ error: error?.message || "Failed to create signed url" }, { status: 500 });
      }
      signedUrls.push({ url: data.signedUrl, token: data.token, path, name: f.name, size: f.size });
    }

    return NextResponse.json({ signedUrls, duplicates, error: null });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
} 