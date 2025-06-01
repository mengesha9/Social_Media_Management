-- Fix RLS policies for businesses table
-- Ensure RLS is enabled and create proper policies for file upload operations

-- First, ensure RLS is enabled on the businesses table
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

-- Create policy for users to read their own business data
CREATE POLICY "Users can read their own business data" ON public.businesses
    FOR SELECT
    USING (user_id = auth.uid());

-- Create policy for users to insert their own business data
CREATE POLICY "Users can insert their own business data" ON public.businesses
    FOR INSERT
    WITH CHECK (user_id = auth.uid());

-- Create policy for users to update their own business data
CREATE POLICY "Users can update their own business data" ON public.businesses
    FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Create policy for users to delete their own business data
CREATE POLICY "Users can delete their own business data" ON public.businesses
    FOR DELETE
    USING (user_id = auth.uid());

-- Also ensure business_financials table has proper RLS policies
ALTER TABLE public.business_financials ENABLE ROW LEVEL SECURITY;

-- Create policy for business_financials based on business ownership
CREATE POLICY "Users can access their own business financials" ON public.business_financials
    FOR ALL
    USING (
        EXISTS (
            SELECT 1
            FROM public.businesses
            WHERE businesses.id = business_financials.business_id
            AND businesses.user_id = auth.uid()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1
            FROM public.businesses
            WHERE businesses.id = business_financials.business_id
            AND businesses.user_id = auth.uid()
        )
    ); 