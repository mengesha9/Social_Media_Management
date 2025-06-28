"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchContactLifecycleHistory, fetchContactsLifecycleHistory, fetchLifecycleFunnelData } from "@/fetches/crm/getContactLifecycleHistoryClient";
import { ContactLifecycleJourney } from "@/fetches/crm/getContactLifecycleHistory";
import { LifecycleFunnelData } from "@/fetches/crm/getContactLifecycleHistoryClient";
import { Calendar, Clock, TrendingUp, ArrowRight } from "lucide-react";

const STAGE_COLORS: Record<string, string> = {
  lead: "bg-blue-100 text-blue-800 border-blue-200",
  demo: "bg-purple-100 text-purple-800 border-purple-200", 
  customer: "bg-green-100 text-green-800 border-green-200",
  future: "bg-yellow-100 text-yellow-800 border-yellow-200",
  networking: "bg-orange-100 text-orange-800 border-orange-200",
  internal: "bg-gray-100 text-gray-800 border-gray-200",
  hiring: "bg-pink-100 text-pink-800 border-pink-200",
  quickchat: "bg-cyan-100 text-cyan-800 border-cyan-200",
  discover: "bg-indigo-100 text-indigo-800 border-indigo-200",
  catchall: "bg-red-100 text-red-800 border-red-200",
  other: "bg-slate-100 text-slate-800 border-slate-200",
};

interface ContactLifecycleJourneyProps {
  contactId?: string;
  showSearch?: boolean;
}

export function ContactLifecycleJourneyComponent({ contactId, showSearch = true }: ContactLifecycleJourneyProps) {
  const [journey, setJourney] = useState<ContactLifecycleJourney | null>(null);
  const [journeys, setJourneys] = useState<ContactLifecycleJourney[]>([]);
  const [funnelData, setFunnelData] = useState<LifecycleFunnelData | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchContactId, setSearchContactId] = useState(contactId || "");
  const [selectedStage, setSelectedStage] = useState<string>("all");
  const [view, setView] = useState<"single" | "list" | "funnel">("single");

  // Load single contact journey
  const loadContactJourney = async (id: string) => {
    if (!id) return;
    
    setLoading(true);
    try {
      const data = await fetchContactLifecycleHistory(id);
      setJourney(data);
    } catch (error) {
      console.error("Error loading contact journey:", error);
    } finally {
      setLoading(false);
    }
  };

  // Load multiple contacts
  const loadContactsJourneys = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchContactsLifecycleHistory({
        limit: 20,
        stage: selectedStage === "all" ? undefined : selectedStage
      });
      setJourneys(result?.data || []);
    } catch (error) {
      console.error("Error loading contacts journeys:", error);
    } finally {
      setLoading(false);
    }
  }, [selectedStage]);

  // Load funnel data
  const loadFunnelData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchLifecycleFunnelData();
      setFunnelData(data);
    } catch (error) {
      console.error("Error loading funnel data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (contactId) {
      loadContactJourney(contactId);
    }
  }, [contactId]);

  useEffect(() => {
    if (view === "list") {
      loadContactsJourneys();
    } else if (view === "funnel") {
      loadFunnelData();
    }
  }, [view, selectedStage, loadContactsJourneys, loadFunnelData]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStageBadgeClass = (stage: string) => {
    return STAGE_COLORS[stage] || STAGE_COLORS.other;
  };

  const renderJourneyTimeline = (journey: ContactLifecycleJourney) => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg">{journey.contactName}</h3>
          <p className="text-sm text-muted-foreground">{journey.contactEmail}</p>
        </div>
        <Badge className={getStageBadgeClass(journey.currentStage)}>
          Current: {journey.currentStage}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <TrendingUp className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium">Stage Changes</span>
            </div>
            <p className="text-2xl font-bold">{journey.totalStageChanges}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Calendar className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium">Days Since First Stage</span>
            </div>
            <p className="text-2xl font-bold">{journey.daysSinceFirstStage}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-purple-500" />
              <span className="text-sm font-medium">Current Stage Duration</span>
            </div>
            <p className="text-2xl font-bold">
              {journey.stageDurations[journey.stageDurations.length - 1]?.durationDays || 0} days
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Timeline */}
      <div className="relative">
        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200"></div>
        <div className="space-y-6">
          {journey.history.map((entry, index) => (
            <div key={entry.id} className="relative flex items-start space-x-4">
              <div className="relative z-10 flex items-center justify-center w-8 h-8 bg-white border-2 border-gray-300 rounded-full">
                <div className={`w-3 h-3 rounded-full ${getStageBadgeClass(entry.newStage).replace('text-', 'bg-').split(' ')[0]}`}></div>
              </div>
              
              <div className="flex-1 min-w-0 pb-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {entry.previousStage && (
                      <>
                        <Badge variant="outline" className={getStageBadgeClass(entry.previousStage)}>
                          {entry.previousStage}
                        </Badge>
                        <ArrowRight className="h-4 w-4 text-gray-400" />
                      </>
                    )}
                    <Badge className={getStageBadgeClass(entry.newStage)}>
                      {entry.newStage}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(entry.changedAt)}
                  </span>
                </div>
                
                {entry.notes && (
                  <p className="mt-2 text-sm text-muted-foreground">{entry.notes}</p>
                )}
                
                <div className="mt-2 text-xs text-muted-foreground">
                  Source: {entry.source} • Duration: {journey.stageDurations[index]?.durationDays || 0} days
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderContactsList = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg">Contact Journeys</h3>
        <Select value={selectedStage} onValueChange={setSelectedStage}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filter by stage" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            <SelectItem value="lead">Lead</SelectItem>
            <SelectItem value="demo">Demo</SelectItem>
            <SelectItem value="customer">Customer</SelectItem>
            <SelectItem value="future">Future</SelectItem>
            <SelectItem value="networking">Networking</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4">
        {journeys.map((journey) => (
          <Card key={journey.contactId} className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => {
                  setSearchContactId(journey.contactId);
                  setView("single");
                  loadContactJourney(journey.contactId);
                }}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium">{journey.contactName}</h4>
                  <p className="text-sm text-muted-foreground">{journey.contactEmail}</p>
                </div>
                <div className="text-right">
                  <Badge className={getStageBadgeClass(journey.currentStage)}>
                    {journey.currentStage}
                  </Badge>
                  <p className="text-xs text-muted-foreground mt-1">
                    {journey.totalStageChanges} changes • {journey.daysSinceFirstStage} days
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderFunnelData = () => (
    <div className="space-y-6">
      <h3 className="font-semibold text-lg">Lifecycle Funnel Analysis</h3>
      
      {funnelData && (
        <div className="grid gap-6">
          {/* Stage Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Current Stage Distribution</CardTitle>
              <CardDescription>Number of contacts in each lifecycle stage</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {funnelData.stageDistribution.map((item) => (
                  <div key={item.stage} className="flex items-center justify-between">
                    <Badge className={getStageBadgeClass(item.stage)}>{item.stage}</Badge>
                    <span className="font-semibold">{item.count}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Average Time in Stage */}
          <Card>
            <CardHeader>
              <CardTitle>Average Time in Each Stage</CardTitle>
              <CardDescription>How long contacts typically spend in each stage</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {funnelData.avgTimeInStage.map((item) => (
                  <div key={item.stage} className="flex items-center justify-between">
                    <Badge variant="outline" className={getStageBadgeClass(item.stage)}>{item.stage}</Badge>
                    <span className="font-semibold">{Math.round(item.avgDays)} days</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Stage Transitions */}
          <Card>
            <CardHeader>
              <CardTitle>Stage Transitions</CardTitle>
              <CardDescription>How contacts move between stages</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {funnelData.transitions.map((transition, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Badge variant="outline" className={getStageBadgeClass(transition.from || 'other')}>
                        {transition.from || 'Initial'}
                      </Badge>
                      <ArrowRight className="h-4 w-4 text-gray-400" />
                      <Badge className={getStageBadgeClass(transition.to)}>{transition.to}</Badge>
                    </div>
                    <span className="font-semibold">{transition.count}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Contact Lifecycle Journey</CardTitle>
            <CardDescription>
              Track how contacts move through different lifecycle stages over time
            </CardDescription>
          </div>
          
          <div className="flex space-x-2">
            <Button 
              variant={view === "single" ? "primary" : "outline"} 
              size="sm"
              onClick={() => setView("single")}
            >
              Single Contact
            </Button>
            <Button 
              variant={view === "list" ? "primary" : "outline"} 
              size="sm"
              onClick={() => setView("list")}
            >
              All Contacts
            </Button>
            <Button 
              variant={view === "funnel" ? "primary" : "outline"} 
              size="sm"
              onClick={() => setView("funnel")}
            >
              Funnel Analysis
            </Button>
          </div>
        </div>

        {showSearch && view === "single" && (
          <div className="flex space-x-2">
            <Input
              placeholder="Enter contact ID..."
              value={searchContactId}
              onChange={(e) => setSearchContactId(e.target.value)}
              className="flex-1"
            />
            <Button onClick={() => loadContactJourney(searchContactId)} disabled={!searchContactId || loading}>
              {loading ? "Loading..." : "Load Journey"}
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent>
        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="text-muted-foreground">Loading...</div>
          </div>
        )}

        {!loading && view === "single" && journey && renderJourneyTimeline(journey)}
        {!loading && view === "single" && !journey && searchContactId && (
          <div className="text-center py-8 text-muted-foreground">
            No journey data found for this contact ID.
          </div>
        )}
        {!loading && view === "single" && !journey && !searchContactId && (
          <div className="text-center py-8 text-muted-foreground">
            Enter a contact ID to view their lifecycle journey.
          </div>
        )}

        {!loading && view === "list" && renderContactsList()}
        {!loading && view === "funnel" && renderFunnelData()}
      </CardContent>
    </Card>
  );
} 