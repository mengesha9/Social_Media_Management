"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Calendar, Clock, User, ExternalLink } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { getContactMeetingsClient } from "@/fetches/admin/getContactMeetingsClient";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Meeting {
  id: string;
  meetingTitle: string;
  date: string;
  duration: number;
  participantEmails?: string[];
}

interface Assignment {
  id: string;
  status: "pending" | "assigned" | "dismissed";
  assignmentType: "auto" | "manual" | null;
  assignedAt: string | null;
  meeting: Meeting;
}

interface ContactMeetingsProps {
  contactId: string;
  contactName: string;
}

export function ContactMeetings({ contactId, contactName }: ContactMeetingsProps) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMeetings();
  }, [contactId]);

  const fetchMeetings = async () => {
    if (!contactId) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const result = await getContactMeetingsClient(contactId);
      if (result.error) {
        setError(result.error);
      } else {
        setAssignments(result.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch contact meetings:", err);
      setError("Failed to load meetings");
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string, type: string | null) => {
    if (status === "assigned") {
      return (
        <Badge variant={type === "auto" ? "default" : "secondary"}>
          {type === "auto" ? "Auto-Assigned" : "Manual"}
        </Badge>
      );
    } else if (status === "pending") {
      return <Badge variant="outline">Pending</Badge>;
    } else {
      return <Badge variant="destructive">Dismissed</Badge>;
    }
  };

  const formatMeetingDate = (dateString: string) => {
    const date = new Date(dateString);
    return {
      date: format(date, "MMM d, yyyy"),
      time: format(date, "h:mm a"),
    };
  };

  if (loading) {
    return (
      <Card className="p-8">
        <div className="flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin mr-3" />
          <span className="text-muted-foreground">Loading meetings...</span>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-8">
        <div className="text-center text-muted-foreground">
          <Calendar className="mx-auto mb-2 h-8 w-8 opacity-50" />
          <p>Failed to load meetings</p>
          <p className="text-sm">{error}</p>
        </div>
      </Card>
    );
  }

  if (assignments.length === 0) {
    return (
      <Card className="p-8">
        <div className="text-center text-muted-foreground">
          <Calendar className="mx-auto mb-4 h-12 w-12 opacity-50" />
          <p className="mb-2 text-lg font-medium">No Meetings Found</p>
          <p className="text-sm">
            {contactName} hasn't been assigned to any meetings yet.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {assignments.length} meeting{assignments.length !== 1 ? 's' : ''} assigned
        </p>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Meeting</TableHead>
              <TableHead>Date & Time</TableHead>
              <TableHead>Duration</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assigned</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assignments.map((assignment) => {
              const { date, time } = formatMeetingDate(assignment.meeting.date);
              return (
                <TableRow key={assignment.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">
                        {assignment.meeting.meetingTitle || "Untitled Meeting"}
                      </div>
                      {assignment.meeting.participantEmails && (
                        <div className="text-sm text-muted-foreground mt-1">
                          {assignment.meeting.participantEmails.length} participant{assignment.meeting.participantEmails.length !== 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{date}</div>
                      <div className="text-sm text-muted-foreground">{time}</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span>{assignment.meeting.duration} min</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {getStatusBadge(assignment.status, assignment.assignmentType)}
                  </TableCell>
                  <TableCell>
                    {assignment.assignedAt ? (
                      <div className="text-sm">
                        {formatDistanceToNow(new Date(assignment.assignedAt), {
                          addSuffix: true,
                        })}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">-</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}