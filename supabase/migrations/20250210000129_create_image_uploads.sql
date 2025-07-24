-- Create image_uploads table
CREATE TABLE "public"."image_uploads" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid NOT NULL,
    "name" text NOT NULL,
    "path" text NOT NULL,
    "size" bigint NOT NULL,
    "ai_summary" text NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "public"."image_uploads" ADD CONSTRAINT "image_uploads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;

-- Add indexes for better performance
CREATE INDEX "image_uploads_user_id_idx" ON "public"."image_uploads"("user_id");
CREATE INDEX "image_uploads_created_at_idx" ON "public"."image_uploads"("created_at");

-- Add RLS (Row Level Security) policies
ALTER TABLE "public"."image_uploads" ENABLE ROW LEVEL SECURITY;

-- Policy to allow users to see only their own image uploads
CREATE POLICY "Users can view their own image uploads" ON "public"."image_uploads"
    FOR SELECT USING (auth.uid() = user_id);

-- Policy to allow users to insert their own image uploads
CREATE POLICY "Users can insert their own image uploads" ON "public"."image_uploads"
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy to allow users to update their own image uploads
CREATE POLICY "Users can update their own image uploads" ON "public"."image_uploads"
    FOR UPDATE USING (auth.uid() = user_id);

-- Policy to allow users to delete their own image uploads
CREATE POLICY "Users can delete their own image uploads" ON "public"."image_uploads"
    FOR DELETE USING (auth.uid() = user_id);

-- Grant permissions
GRANT ALL ON "public"."image_uploads" TO "authenticated";
GRANT ALL ON "public"."image_uploads" TO "service_role"; 