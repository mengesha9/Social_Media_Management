/* eslint-disable react-hooks/exhaustive-deps */
"use client"
import React, { useState, useEffect } from "react"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import {  z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form } from "@/components/ui/form"
import StandardInput from "@/components/agents/build/forms/items/standard-input"
import SwitchInput from "@/components/agents/build/forms/items/switch-input"
import {deleteUser} from "@/lib/utils/supabase/deleteUser"
import {createClient} from "@/lib/utils/supabase/client"
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog"
import { useToast } from "@/hooks/use-toast"
import { User } from "@supabase/supabase-js"

// Define the user data type using Zod
const UserDataSchema = z.object({
  name: z.string().default(""),
  email: z.string().email().optional().or(z.literal("")).default(""),
  country: z.string().default(""),
  shareData: z.boolean().default(true)
});

type UserData = z.infer<typeof UserDataSchema>;

const AccountPage = () => {
  const { toast } = useToast();
  const [userId, setUserId] = useState<string | null>(null);
  const [userData, setUserData] = useState<UserData>({
    name: "",
    email: "",
    country: "",
    shareData: true
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  const form = useForm<UserData>({
    resolver: zodResolver(UserDataSchema),
    defaultValues: userData
  });

  useEffect(() => {
    const fetchUser = async () => {
      try {
        setIsInitializing(true);
        const supabase = createClient();
        
        // First check for an active session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        console.log("Client-side session check:", {
          hasSession: !!session,
          error: sessionError?.message
        });
        
        if (sessionError) {
          console.error("Session error:", sessionError);
          toast({
            title: "Authentication Error",
            description: "Please sign in to access this page",
            variant: "destructive",
          });
          return;
        }

        if (!session?.user) {
          console.error("No active session found");
          toast({
            title: "Authentication Error",
            description: "Please sign in to access this page",
            variant: "destructive",
          });
          return;
        }

        console.log("Session found:", {
          id: session.user.id,
          email: session.user.email,
          role: session.user.role
        });

        setUserId(session.user.id);
        await loadUserData(session.user);
      } catch (err) {
        console.error("Error fetching user:", err);
        toast({
          title: "Error",
          description: "Failed to fetch user information",
          variant: "destructive",
        });
      } finally {
        setIsInitializing(false);
      }
    };
    
    fetchUser();
  }, []);

  const loadUserData = async (user: User) => {
    try {
      if (user) {
        const userData = UserDataSchema.parse({
          name: user.user_metadata?.full_name ?? "",
          email: user.email ?? "",
          country: user.user_metadata?.country ?? "",
          shareData: user.user_metadata?.shareData ?? true
        });
        
        setUserData(userData);
        form.reset(userData);
      }
    } catch (error: unknown) {
      console.error("Error loading user data:", error);
      toast({
        title: "Error",
        description: "Failed to load user data",
        variant: "destructive",
      });
    }
  };

  const onSave = async (values: z.infer<typeof UserDataSchema>) => {
    try {
      setIsLoading(true);
      
      // Validate the data using the Zod schema
      const parsedData = UserDataSchema.safeParse(values);

      if (!parsedData.success) {
        toast({
          title: "Validation Error",
          description: "Please check your input values.",
          variant: "destructive",
        });
        return;
      }

      // Check if user is authenticated
      const supabase = createClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      console.log("Pre-update session check:", {
        hasSession: !!session,
        error: sessionError?.message
      });

      if (sessionError || !session?.user) {
        console.error("Session error:", sessionError);
        toast({
          title: "Authentication Error",
          description: "Please sign in again to update your profile.",
          variant: "destructive",
        });
        return;
      }

      console.log("Sending update request with data:", parsedData.data);
      console.log("Current session user:", session.user.id);

      // Update user profile through the API
      const response = await fetch("/api/user", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Authorization": `Bearer ${session.access_token}`
        },
        credentials: "include", // Important for sending cookies
        body: JSON.stringify(parsedData.data),
      });

      let result;
      try {
        result = await response.json();
      } catch (parseError) {
        console.error("Error parsing response:", parseError);
        toast({
          title: "Error",
          description: "Failed to parse server response.",
          variant: "destructive",
        });
        return;
      }


      if (!response.ok) {
        toast({
          title: "Error",
          description: result?.error || "Failed to update profile.",
          variant: "destructive",
        });
        return;
      }

      // Update successful
      setUserData(parsedData.data);
      toast({
        title: "Success",
        description: "Your profile has been updated successfully.",
        variant: "default",
      });
      
    } catch (error) {
      console.error("Error saving user data:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const onCancel = async () => {
    form.reset(userData);
  };

  if (isInitializing) {
    return (
      <SectionLayout flexDirection="column" gap="md">
        <div className="flex items-center justify-center p-8">
          <div className="text-gray-500">Loading user information...</div>
        </div>
      </SectionLayout>
    );
  }

  if (!userId) {
    return (
      <SectionLayout flexDirection="column" gap="md">
        <div className="flex items-center justify-center p-8">
          <div className="text-gray-500">Please sign in to access this page</div>
        </div>
      </SectionLayout>
    );
  }

  return (
    <SectionLayout flexDirection="column" gap="md">
      <StandardHeader
        title="Personal info"
        subtitle="Update your photo and personal details here."
        size="xs"
        className="justify-between"
      >
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onCancel}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={form.handleSubmit(onSave)}
            disabled={isLoading}
          >
            {isLoading ? "Saving..." : "Save"}
          </Button>
        </div>
      </StandardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSave)} className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 border-y border-gray-200 py-4">
            <div className="border-b border-gray-200 pb-4">
              <StandardInput
                label="Name"
                control={form.control}
                name="name"
                type="text"
                displayType="row"
                required
              />
            </div>
            <div>
              <StandardInput
                label="Email address"
                control={form.control}
                name="email"
                type="email"
                displayType="row"
                required
              />
            </div>
          </div>
          <div className="flex flex-col gap-4 border-y border-gray-200 py-4">
            <div className="border-b border-gray-200 pb-4">
              <StandardInput
                label="Country"
                control={form.control}
                name="country"
                type="text"
                displayType="row"
                required
              />
            </div>
            <div>
              <SwitchInput
                label="Share data for training purposes"
                labelDescription="Agents by Squib use your data to improve agent's response and experience"
                control={form.control}
                name="shareData"
              />
            </div>
          </div>
        </form>
      </Form>
      <div className="flex flex-col gap-4">
        <p className="text-sm font-medium text-gray-800">
          Delete account or data?
        </p>
        <div className="flex gap-2">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                Delete account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete your account? This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={async () => {
                    await deleteUser();
                  }}
                >
                  Confirm
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button variant="destructive-outline" size="sm">
            Delete data
          </Button>
        </div>
      </div>
    </SectionLayout>
  )
}

export default AccountPage
