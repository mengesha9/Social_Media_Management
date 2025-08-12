"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Assignment {
  id: string;
  status: "pending" | "assigned" | "dismissed";
  assignmentType: "auto" | "manual" | null;
  assignedAt: string | null;
  candidateEmails: string[] | null;
  meeting: {
    meetingTitle: string;
    date: string;
    duration: number;
  };
  user?: {
    fullName: string;
    email: string;
  };
}

export function AssignedMeetingsTable() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  useEffect(() => {
    fetchAssignments();
  }, []);

  const fetchAssignments = async () => {
    try {
      const response = await fetch("/api/admin/crm/meeting-assignments/all");
      const data = await response.json();
      if (data.success) {
        setAssignments(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch assignments:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredAssignments = assignments.filter(
    assignment => statusFilter === "all" || assignment.status === statusFilter
  );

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
          {filteredAssignments.length} assignments
        </p>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="assigned">Assigned</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="dismissed">Dismissed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Meeting</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assigned To</TableHead>
              <TableHead>Assigned</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAssignments.map((assignment) => (
              <TableRow key={assignment.id}>
                <TableCell className="font-medium">
                  {assignment.meeting.meetingTitle}
                  <div className="text-sm text-muted-foreground">
                    {assignment.meeting.duration} minutes
                  </div>
                </TableCell>
                <TableCell>
                  {new Date(assignment.meeting.date).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  {getStatusBadge(assignment.status, assignment.assignmentType)}
                </TableCell>
                <TableCell className="max-w-xs">
                  {assignment.user ? (
                    <div>
                      <div className="font-medium">{assignment.user.fullName}</div>
                      <div className="text-sm text-muted-foreground whitespace-normal">
                        {assignment.user.email}
                      </div>
                    </div>
                  ) : assignment.candidateEmails ? (
                    <div className="text-sm text-muted-foreground whitespace-normal">
                      {assignment.candidateEmails.join(", ")}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell>
                  {assignment.assignedAt ? (
                    formatDistanceToNow(new Date(assignment.assignedAt), {
                      addSuffix: true,
                    })
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}