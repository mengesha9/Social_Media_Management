"use client";

import React, { useState, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Filter, Users, Building2, Phone, Mail, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { CRMContact } from "@/fetches/crm/getCRMContacts";
import type { CRMStats } from "@/fetches/crm/getCRMStats";

interface CRMPanelClientProps {
  initialContacts: CRMContact[];
  initialTotal: number;
  statsData: CRMStats | null;
  searchParams: {
    search: string;
    lifecycleStage: string;
    leadSource: string;
    page: number;
    sortBy: string;
    sortOrder: string;
  };
}

const LIFECYCLE_STAGES = [
  { value: "all", label: "All Stages" },
  { value: "subscriber", label: "Subscriber" },
  { value: "lead", label: "Lead" },
  { value: "marketingqualifiedlead", label: "Marketing Qualified Lead" },
  { value: "salesqualifiedlead", label: "Sales Qualified Lead" },
  { value: "opportunity", label: "Opportunity" },
  { value: "customer", label: "Customer" },
  { value: "evangelist", label: "Evangelist" },
  { value: "other", label: "Other" },
];

const LEAD_SOURCES = [
  { value: "all", label: "All Sources" },
  { value: "Rb2b", label: "Rb2b" },
  { value: "Organic socials (X, LinkedIn, etc)", label: "Social Media" },
  { value: "In person Event", label: "Events" },
  { value: "Email", label: "Email" },
  { value: "Lead Sourcing Software", label: "Lead Software" },
];

export function CRMPanelClient({ 
  initialContacts, 
  initialTotal, 
  statsData,
  searchParams 
}: CRMPanelClientProps) {
  const router = useRouter();
  const urlSearchParams = useSearchParams();
  
  const [searchTerm, setSearchTerm] = useState(searchParams.search);
  const [selectedLifecycleStage, setSelectedLifecycleStage] = useState(searchParams.lifecycleStage || "all");
  const [selectedLeadSource, setSelectedLeadSource] = useState(searchParams.leadSource || "all");

  // Update URL with new filters
  const updateFilters = (newFilters: Partial<typeof searchParams>) => {
    const params = new URLSearchParams(urlSearchParams?.toString() || "");
    
    Object.entries(newFilters).forEach(([key, value]) => {
      if (value) {
        params.set(key, value.toString());
      } else {
        params.delete(key);
      }
    });
    
    // Reset to page 1 when filters change
    if (newFilters.search !== undefined || newFilters.lifecycleStage !== undefined || newFilters.leadSource !== undefined) {
      params.delete('page');
    }
    
    router.push(`?${params.toString()}`);
  };

  // Handle search
  const handleSearch = () => {
    updateFilters({ search: searchTerm });
  };

  // Handle filter changes
  const handleLifecycleStageChange = (value: string) => {
    setSelectedLifecycleStage(value);
    updateFilters({ lifecycleStage: value === "all" ? "" : value });
  };

  const handleLeadSourceChange = (value: string) => {
    setSelectedLeadSource(value);
    updateFilters({ leadSource: value === "all" ? "" : value });
  };

  // Handle pagination
  const handlePageChange = (page: number) => {
    updateFilters({ page });
  };

  // Helper functions
  const getLifecycleStageColor = (stage: string) => {
    const colors: Record<string, string> = {
      subscriber: "bg-gray-100 text-gray-800",
      lead: "bg-blue-100 text-blue-800",
      marketingqualifiedlead: "bg-yellow-100 text-yellow-800",
      salesqualifiedlead: "bg-orange-100 text-orange-800",
      opportunity: "bg-purple-100 text-purple-800",
      customer: "bg-green-100 text-green-800",
      evangelist: "bg-pink-100 text-pink-800",
      other: "bg-gray-100 text-gray-800",
    };
    return colors[stage] || "bg-gray-100 text-gray-800";
  };

  const getInitials = (firstName?: string | null, lastName?: string | null, email?: string) => {
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`.toUpperCase();
    }
    if (firstName) {
      return firstName[0].toUpperCase();
    }
    if (lastName) {
      return lastName[0].toUpperCase();
    }
    if (email) {
      return email[0].toUpperCase();
    }
    return "?";
  };

  const formatName = (contact: CRMContact) => {
    const parts = [contact.firstName, contact.lastName].filter(Boolean);
    return parts.length > 0 ? parts.join(" ") : contact.email;
  };

  // Pipeline visualization data
  const pipelineData = useMemo(() => {
    if (!statsData) return [];
    
    return [
      { stage: "Leads", count: statsData.contactsByLifecycleStage?.lead || 0, color: "bg-blue-500" },
      { stage: "MQL", count: statsData.contactsByLifecycleStage?.marketingqualifiedlead || 0, color: "bg-yellow-500" },
      { stage: "SQL", count: statsData.contactsByLifecycleStage?.salesqualifiedlead || 0, color: "bg-orange-500" },
      { stage: "Opportunity", count: statsData.contactsByLifecycleStage?.opportunity || 0, color: "bg-purple-500" },
      { stage: "Customer", count: statsData.contactsByLifecycleStage?.customer || 0, color: "bg-green-500" },
    ];
  }, [statsData]);

  const totalPages = Math.ceil(initialTotal / 20);
  const currentPage = searchParams.page;

  return (
    <div className="space-y-6">
      {/* Pipeline Visualization */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Sales Pipeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            {pipelineData.map((stage) => (
              <div key={stage.stage} className="flex flex-col items-center">
                <div className={`w-16 h-16 rounded-full ${stage.color} flex items-center justify-center text-white font-bold`}>
                  {stage.count}
                </div>
                <div className="text-sm text-muted-foreground mt-2">{stage.stage}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filters and Search */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search contacts..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                />
              </div>
            </div>
            <Button onClick={handleSearch}>Search</Button>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4">
            <Select value={selectedLifecycleStage} onValueChange={handleLifecycleStageChange}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Lifecycle Stage" />
              </SelectTrigger>
              <SelectContent>
                {LIFECYCLE_STAGES.map((stage) => (
                  <SelectItem key={stage.value} value={stage.value}>
                    {stage.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedLeadSource} onValueChange={handleLeadSourceChange}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Lead Source" />
              </SelectTrigger>
              <SelectContent>
                {LEAD_SOURCES.map((source) => (
                  <SelectItem key={source.value} value={source.value}>
                    {source.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Contacts Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Contacts ({initialTotal.toLocaleString()})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contact</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialContacts.map((contact) => (
                  <TableRow key={contact.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">
                            {getInitials(contact.firstName, contact.lastName, contact.email)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{formatName(contact)}</div>
                          <div className="text-sm text-muted-foreground">{contact.email}</div>
                          {contact.jobTitle && (
                            <div className="text-xs text-muted-foreground">{contact.jobTitle}</div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {contact.company ? (
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                          <span>{contact.company.name}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge className={getLifecycleStageColor(contact.lifecycleStage || "other")}>
                        {LIFECYCLE_STAGES.find(s => s.value === contact.lifecycleStage)?.label || "Other"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {contact.leadSource || "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {contact.phone && (
                          <Button size="sm" variant="outline" className="h-8 w-8 p-0">
                            <Phone className="h-4 w-4" />
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className="h-8 w-8 p-0">
                          <Mail className="h-4 w-4" />
                        </Button>
                        {contact.hubspotId && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 w-8 p-0"
                            onClick={() => window.open(`https://app.hubspot.com/contacts/your-portal-id/contact/${contact.hubspotId}`, '_blank')}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <div className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
