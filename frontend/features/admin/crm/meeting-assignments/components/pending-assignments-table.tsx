"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/utils/toast";
import { Loader2, UserPlus, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { UserSelector } from "./user-selector";
import { createClient } from "@/lib/supabase/client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface PendingAssignment {
  id: string;
  meetingId: string;
  candidateEmails: string[];
  createdAt: string;
  meeting: {
    meetingTitle: string;
    date: string;
    duration: number;
  };
}

export function PendingAssignmentsTable() {
  const [assignments, setAssignments] = useState<PendingAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<PendingAssignment | null>(null);
  const [showUserSelector, setShowUserSelector] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    fetchCurrentUser();
    fetchPendingAssignments();
  }, []);

  const fetchCurrentUser = async () => {
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
      }
    } catch (error) {
      console.error("Failed to get current user:", error);
    }
  };

  const fetchPendingAssignments = async () => {
    try {
      const response = await fetch("/api/admin/crm/meeting-assignments/pending");
      const data = await response.json();
      if (data.success) {
        setAssignments(data.data);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch pending assignments",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (assignmentId: string, targets: Array<{ id: string; type: 'user' | 'contact' }>) => {
    if (!currentUserId) {
      toast({
        title: "Error",
        description: "User not authenticated",
        variant: "destructive",
      });
      return;
    }

    setAssigningId(assignmentId);
    try {
      const requestBody: any = {
        assignmentId,
        assignedBy: currentUserId,
      };

      // If multiple targets, use the new format, otherwise use legacy format for backward compatibility
      if (targets.length > 1) {
        requestBody.targets = targets;
      } else if (targets.length === 1) {
        requestBody.targetId = targets[0].id;
        requestBody.targetType = targets[0].type;
      }

      const response = await fetch("/api/admin/crm/meeting-assignments/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      if (data.success) {
        const participantCount = targets.length;
        toast({
          title: "Success",
          description: `Meeting assigned to ${participantCount} participant${participantCount !== 1 ? 's' : ''} successfully`,
          variant: "success",
        });
        fetchPendingAssignments();
        setShowUserSelector(false);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to assign meeting",
        variant: "destructive",
      });
    } finally {
      setAssigningId(null);
    }
  };

  const handleDismiss = async (assignmentId: string) => {
    if (!currentUserId) {
      toast({
        title: "Error",
        description: "User not authenticated",
        variant: "destructive",
      });
      return;
    }

    setDismissingId(assignmentId);
    try {
      const response = await fetch("/api/admin/crm/meeting-assignments/dismiss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId,
          reviewedBy: currentUserId,
          notes: "No matching user found",
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast({
          title: "Success",
          description: "Assignment dismissed",
          variant: "success",
        });
        fetchPendingAssignments();
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to dismiss assignment",
        variant: "destructive",
      });
    } finally {
      setDismissingId(null);
    }
  };

  if (loading) {
    return (
      <Card className="p-8">
        <div className="flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </Card>
    );
  }

  if (assignments.length === 0) {
    return (
      <Card className="p-8">
        <p className="text-center text-muted-foreground">
          No pending assignments to review
        </p>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Meeting</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Candidate Emails</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assignments.map((assignment) => (
              <TableRow key={assignment.id}>
                <TableCell className="font-medium">
                  {assignment.meeting.meetingTitle}
                </TableCell>
                <TableCell>
                  {new Date(assignment.meeting.date).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <div className="space-y-1">
                    {assignment.candidateEmails.map((email) => (
                      <div key={email} className="text-sm">
                        {email}
                      </div>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  {formatDistanceToNow(new Date(assignment.createdAt), {
                    addSuffix: true,
                  })}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end space-x-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedAssignment(assignment);
                        setShowUserSelector(true);
                      }}
                      disabled={assigningId === assignment.id}
                    >
                      {assigningId === assignment.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <UserPlus className="h-4 w-4" />
                      )}
                      Assign
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDismiss(assignment.id)}
                      disabled={dismissingId === assignment.id}
                    >
                      {dismissingId === assignment.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <X className="h-4 w-4" />
                      )}
                      Dismiss
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={showUserSelector} onOpenChange={setShowUserSelector}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Meeting Participants</DialogTitle>
            <DialogDescription>
              Select one or more participants to assign the meeting "{selectedAssignment?.meeting.meetingTitle}". Each participant will receive their own assignment record.
            </DialogDescription>
          </DialogHeader>
          {selectedAssignment && (
            <UserSelector
              onSelect={(targets) => handleAssign(selectedAssignment.id, targets)}
              candidateEmails={selectedAssignment.candidateEmails}
              multiSelect={true}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}