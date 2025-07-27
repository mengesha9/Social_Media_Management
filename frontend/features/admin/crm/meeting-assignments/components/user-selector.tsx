"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Search } from "lucide-react";
import { cn } from "@/utils/ui/utils";

interface User {
  id: string;
  fullName: string;
  email: string;
  type: 'user' | 'contact';
}

interface UserSelectorProps {
  onSelect: (targetId: string, targetType: 'user' | 'contact') => void;
  candidateEmails?: string[];
}

export function UserSelector({ onSelect, candidateEmails = [] }: UserSelectorProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await fetch("/api/admin/users-and-contacts");
      const data = await response.json();
      if (data.success && data.data) {
        setUsers(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch users and contacts:", error);
      // Mock data for development
      setUsers([
        { id: "1", fullName: "John Doe", email: "john.doe@testcompany.com", type: "user" },
        { id: "2", fullName: "Jane Smith", email: "jane.smith@acmecorp.com", type: "contact" },
        { id: "3", fullName: "Bob Johnson", email: "bob@techstartup.io", type: "user" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(
    (user) =>
      user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const isCandidateEmail = (email: string) => {
    return candidateEmails.some(
      (candidate) => candidate.toLowerCase() === email.toLowerCase()
    );
  };

  if (loading) {
    return (
      <div className="flex justify-center p-4">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search users and contacts by name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="max-h-60 overflow-y-auto space-y-2">
        {filteredUsers.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">
            No users or contacts found
          </p>
        ) : (
          filteredUsers.map((user) => (
            <div
              key={user.id}
              className={cn(
                "p-3 rounded-lg border cursor-pointer transition-colors",
                selectedUserId === user.id
                  ? "border-primary bg-primary/5"
                  : "hover:bg-accent",
                isCandidateEmail(user.email) && "border-green-500 bg-green-50"
              )}
              onClick={() => setSelectedUserId(user.id)}
            >
              <div className="flex items-center justify-between">
                <div className="font-medium">{user.fullName}</div>
                <span className={cn(
                  "text-xs px-2 py-1 rounded-full",
                  user.type === 'user' 
                    ? "bg-blue-100 text-blue-700" 
                    : "bg-purple-100 text-purple-700"
                )}>
                  {user.type === 'user' ? 'User' : 'Contact'}
                </span>
              </div>
              <div className="text-sm text-muted-foreground">{user.email}</div>
              {isCandidateEmail(user.email) && (
                <div className="text-xs text-green-600 mt-1">
                  Matches candidate email
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Button
        className="w-full"
        onClick={() => {
          if (selectedUserId) {
            const selectedUser = filteredUsers.find(u => u.id === selectedUserId);
            if (selectedUser) {
              onSelect(selectedUserId, selectedUser.type);
            }
          }
        }}
        disabled={!selectedUserId}
      >
        Assign to Selected {filteredUsers.find(u => u.id === selectedUserId)?.type === 'contact' ? 'Contact' : 'User'}
      </Button>
    </div>
  );
}