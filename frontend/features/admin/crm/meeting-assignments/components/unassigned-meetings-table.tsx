"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/utils/toast";
import { Loader2, PlayCircle } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface UnassignedMeeting {
  id: string;
  participantEmails: string[];
  meetingTitle: string;
  date: string;
}

export function UnassignedMeetingsTable() {
  const [meetings, setMeetings] = useState<UnassignedMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [bulkProcessing, setBulkProcessing] = useState(false);

  useEffect(() => {
    fetchUnassignedMeetings();
  }, []);

  const fetchUnassignedMeetings = async () => {
    try {
      const response = await fetch("/api/admin/crm/meeting-assignments/unassigned");
      const data = await response.json();
      if (data.success) {
        setMeetings(data.data);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch unassigned meetings",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const processMeeting = async (meetingId: string) => {
    setProcessingId(meetingId);
    try {
      const response = await fetch("/api/admin/crm/meeting-assignments/bulk-process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingIds: [meetingId] }),
      });

      const data = await response.json();
      if (data.success) {
        toast({
          title: "Success",
          description: `Meeting processed: ${data.data.assigned} assigned, ${data.data.pending} pending`,
          variant: "success",
        });
        fetchUnassignedMeetings();
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to process meeting",
        variant: "destructive",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const processBulk = async () => {
    setBulkProcessing(true);
    try {
      const response = await fetch("/api/admin/crm/meeting-assignments/bulk-process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();
      if (data.success) {
        toast({
          title: "Bulk Processing Complete",
          description: `Processed ${data.data.processed} meetings: ${data.data.assigned} assigned, ${data.data.pending} pending`,
          variant: "success",
        });
        fetchUnassignedMeetings();
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Bulk processing failed",
        variant: "destructive",
      });
    } finally {
      setBulkProcessing(false);
    }
  };

  const filterEmails = (emails: string[] | undefined) => {
    if (!emails) return [];
    return emails.filter(
      email => !email.includes("@heysquib.com") && !email.includes("@squiblabs.ai")
    );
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

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {meetings.length} unassigned meetings found
        </p>
        <Button 
          onClick={processBulk} 
          disabled={bulkProcessing || meetings.length === 0}
        >
          {bulkProcessing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <PlayCircle className="mr-2 h-4 w-4" />
              Process All
            </>
          )}
        </Button>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Meeting</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>External Participants</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {meetings.map((meeting) => (
              <TableRow key={meeting.id}>
                <TableCell className="font-medium">
                  {meeting.meetingTitle || "Untitled Meeting"}
                </TableCell>
                <TableCell>
                  {new Date(meeting.date).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <div className="space-y-1">
                    {filterEmails(meeting.participantEmails).map((email) => (
                      <div key={email} className="text-sm">
                        {email}
                      </div>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    onClick={() => processMeeting(meeting.id)}
                    disabled={processingId === meeting.id}
                  >
                    {processingId === meeting.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Process"
                    )}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}