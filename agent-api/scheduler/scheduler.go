package scheduler

import (
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"
)

type Scheduler struct {
	stopChan      chan struct{}
	expressApiUrl string
	expressSecret string
}

func NewScheduler(expressApiUrl string, expressSecret string) *Scheduler {
	return &Scheduler{
		stopChan:      make(chan struct{}),
		expressApiUrl: expressApiUrl,
		expressSecret: expressSecret,
	}
}

func (s *Scheduler) Start() {
	go s.runScheduler()
}

func (s *Scheduler) Stop() {
	close(s.stopChan)
}

func (s *Scheduler) runScheduler() {
	// Run retention email check on startup
	log.Println("Running initial retention email check...")
	s.checkRetentionEmails()

	analyticsTicker := time.NewTicker(24 * time.Hour)
	firefliesTicker := time.NewTicker(5 * time.Minute)               // every 5 minutes
	crmTicker := time.NewTicker(5 * time.Minute)                     // every 5 mins
	hubspotSyncTicker := time.NewTicker(5 * time.Minute)             // every 5 mins
	trialExpirationTicker := time.NewTicker(1 * time.Hour)           // check hourly for expired trials
	retentionEmailTicker := time.NewTicker(1 * time.Hour)            // check hourly for retention emails to catch users at exact thresholds
	firstActionNotificationTicker := time.NewTicker(5 * time.Minute) // check every 5 minutes for first actions
	// dailyReportsTicker := time.NewTicker(24 * time.Hour)             // generate daily reports once per day - DISABLED
	twitterAnalyticsTicker := time.NewTicker(6 * time.Hour)        // update twitter analytics every 6 hours
	agentLimitEnforcementTicker := time.NewTicker(5 * time.Minute) // check every 5 minutes for agent limit enforcement
	communityEngagementTicker := time.NewTicker(5 * time.Minute)   // check every 5 minutes for community engagement
	// twitterAnalyticsTicker := time.NewTicker(6 * time.Hour)          // update twitter analytics every 6 hours
	defer analyticsTicker.Stop()
	defer firefliesTicker.Stop()
	defer crmTicker.Stop()
	defer hubspotSyncTicker.Stop()
	defer trialExpirationTicker.Stop()
	defer retentionEmailTicker.Stop()
	defer firstActionNotificationTicker.Stop()
	defer agentLimitEnforcementTicker.Stop()
	defer communityEngagementTicker.Stop()
	// defer dailyReportsTicker.Stop() - DISABLED

	for {
		select {
		case <-analyticsTicker.C:
			s.collectHourlyAnalytics()
		case <-firefliesTicker.C:
			s.syncFirefliesData()
		case <-crmTicker.C:
			s.triggerCRMTaskCheck()
		case <-hubspotSyncTicker.C:
			s.syncHubspotData()
		case <-trialExpirationTicker.C:
			s.checkExpiredTrials()
		case <-retentionEmailTicker.C:
			s.checkRetentionEmails()
		case <-firstActionNotificationTicker.C:
			s.checkFirstActionNotifications()
		// case <-dailyReportsTicker.C:
		// 	s.generateDailyReports() - DISABLED
		case <-twitterAnalyticsTicker.C:
			s.updateTwitterAnalytics()
		case <-agentLimitEnforcementTicker.C:
			s.enforceAgentLimits()
		case <-communityEngagementTicker.C:
			s.processCommunityEngagement()
		case <-s.stopChan:
			return
		}
	}
}

func (s *Scheduler) collectHourlyAnalytics() {
	req, err := http.NewRequest("POST", s.expressApiUrl+"/analytics/daily-analytics", nil)
	if err != nil {
		fmt.Println("Error creating request: ", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{}
	_, err = client.Do(req)
	if err != nil {
		fmt.Println("Error sending request to express api: ", err)
		return
	}
}

func (s *Scheduler) updateTwitterAnalytics() {
	req, err := http.NewRequest("POST", s.expressApiUrl+"/analytics/twitter-analytics", nil)
	if err != nil {
		fmt.Println("Error creating request: ", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{}
	_, err = client.Do(req)
	if err != nil {
		fmt.Println("Error sending request to express api: ", err)
		return
	}
}

func (s *Scheduler) triggerCRMTaskCheck() {
	// Clean up URL to prevent double slashes
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/crm/tasks/check-and-notify"
	fullUrl := baseUrl + endpoint

	req, err := http.NewRequest("POST", fullUrl, nil)
	if err != nil {
		log.Printf("Error creating CRM task check request: %v", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error triggering CRM task check: %v", err)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		bodyBytes, _ := io.ReadAll(resp.Body)
		bodyString := string(bodyBytes)
		log.Printf("⚠️ CRM task check returned status: %d", resp.StatusCode)
		log.Printf("📝 Response body: %s", bodyString)
	}
}

// Sync Fireflies data
func (s *Scheduler) syncFirefliesData() {
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/crm/fireflies/sync"
	fullUrl := baseUrl + endpoint

	// Sync data from the last 1 day by default for scheduled runs
	requestBody := strings.NewReader(`{"daysBack": 1}`)

	req, err := http.NewRequest("POST", fullUrl, requestBody)
	if err != nil {
		log.Printf("Error creating Fireflies sync request: %v", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 10 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error triggering Fireflies sync: %v", err)
		return
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	bodyString := string(bodyBytes)

	if resp.StatusCode != 200 {
		log.Printf("❌ Fireflies sync failed with status %d: %s", resp.StatusCode, bodyString)
	}
}

// Pull current contacts and companies from Hubspot and sync to db
func (s *Scheduler) syncHubspotData() {

	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/crm/sync"
	fullUrl := baseUrl + endpoint

	// Use incremental sync for scheduled runs to be more efficient
	requestBody := strings.NewReader(`{"syncType": "incremental", "includeActivities": false}`)

	req, err := http.NewRequest("POST", fullUrl, requestBody)
	if err != nil {
		log.Printf("Error creating HubSpot sync request: %v", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 15 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error triggering HubSpot sync: %v", err)
		return
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	bodyString := string(bodyBytes)

	if resp.StatusCode != 200 {
		log.Printf("❌ HubSpot sync failed with status %d: %s", resp.StatusCode, bodyString)
	}
}

func (s *Scheduler) checkExpiredTrials() {
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/stripe/check-expired-trials"
	fullUrl := baseUrl + endpoint

	req, err := http.NewRequest("POST", fullUrl, nil)
	if err != nil {
		log.Printf("Error creating expired trials check request: %v", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{Timeout: 5 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error checking expired trials: %v", err)
		return
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	bodyString := string(bodyBytes)

	if resp.StatusCode == 200 {
		log.Printf("✅ Expired trials check completed: %s", bodyString)
	} else {
		log.Printf("❌ Expired trials check failed with status %d: %s", resp.StatusCode, bodyString)
	}
}

func (s *Scheduler) checkRetentionEmails() {
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/retention/scheduled-check"
	fullUrl := baseUrl + endpoint

	req, err := http.NewRequest("POST", fullUrl, nil)
	if err != nil {
		log.Printf("Error creating retention email check request: %v", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{Timeout: 10 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error checking retention emails: %v", err)
		return
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	bodyString := string(bodyBytes)

	if resp.StatusCode == 200 {
		log.Printf("✅ Retention email check completed: %s", bodyString)
	} else {
		log.Printf("❌ Retention email check failed with status %d: %s", resp.StatusCode, bodyString)
	}
}

func (s *Scheduler) checkFirstActionNotifications() {
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/notifications/check-first-actions"
	fullUrl := baseUrl + endpoint

	req, err := http.NewRequest("POST", fullUrl, nil)
	if err != nil {
		log.Printf("Error creating first action notification check request: %v", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{Timeout: 5 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error checking first action notifications: %v", err)
		return
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	bodyString := string(bodyBytes)

	if resp.StatusCode == 200 {
		log.Printf("✅ First action notification check completed: %s", bodyString)
	} else {
		log.Printf("❌ First action notification check failed with status %d: %s", resp.StatusCode, bodyString)
	}
}

func (s *Scheduler) enforceAgentLimits() {
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/stripe/enforce-agent-limits"
	fullUrl := baseUrl + endpoint

	req, err := http.NewRequest("POST", fullUrl, nil)
	if err != nil {
		log.Printf("Error creating agent limit enforcement request: %v", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{Timeout: 5 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error enforcing agent limits: %v", err)
		return
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	bodyString := string(bodyBytes)

	if resp.StatusCode == 200 {
		// Only log if agents were actually stopped
		if strings.Contains(bodyString, `"totalAgentsStopped":0`) {
			// Silent when no agents needed to be stopped
			return
		}
		log.Printf("⚠️ Agent limit enforcement completed: %s", bodyString)
	} else {
		log.Printf("❌ Agent limit enforcement failed with status %d: %s", resp.StatusCode, bodyString)
	}
}

func (s *Scheduler) processCommunityEngagement() {
	// Process Twitter community engagement
	go func() {
		baseUrl := strings.TrimRight(s.expressApiUrl, "/")
		endpoint := "/community/process-engagement"
		fullUrl := baseUrl + endpoint

		requestBody := strings.NewReader(`{"platform": "twitter"}`)

		req, err := http.NewRequest("POST", fullUrl, requestBody)
		if err != nil {
			log.Printf("Error creating Twitter community engagement request: %v", err)
			return
		}
		req.Header.Set("X-Express-Secret", s.expressSecret)
		req.Header.Set("Content-Type", "application/json")

		client := &http.Client{Timeout: 5 * time.Minute}
		resp, err := client.Do(req)
		if err != nil {
			log.Printf("Error processing Twitter community engagement: %v", err)
			return
		}
		defer resp.Body.Close()

		if resp.StatusCode != 200 {
			bodyBytes, _ := io.ReadAll(resp.Body)
			log.Printf("❌ Twitter community engagement failed with status %d: %s", resp.StatusCode, string(bodyBytes))
		}
	}()

	// Process LinkedIn community engagement
	go func() {
		baseUrl := strings.TrimRight(s.expressApiUrl, "/")
		endpoint := "/community/process-engagement"
		fullUrl := baseUrl + endpoint

		requestBody := strings.NewReader(`{"platform": "linkedin"}`)

		req, err := http.NewRequest("POST", fullUrl, requestBody)
		if err != nil {
			log.Printf("Error creating LinkedIn community engagement request: %v", err)
			return
		}
		req.Header.Set("X-Express-Secret", s.expressSecret)
		req.Header.Set("Content-Type", "application/json")

		client := &http.Client{Timeout: 5 * time.Minute}
		resp, err := client.Do(req)
		if err != nil {
			log.Printf("Error processing LinkedIn community engagement: %v", err)
			return
		}
		defer resp.Body.Close()

		if resp.StatusCode != 200 {
			bodyBytes, _ := io.ReadAll(resp.Body)
			log.Printf("❌ LinkedIn community engagement failed with status %d: %s", resp.StatusCode, string(bodyBytes))
		}
	}()
}

// Daily report generation - DISABLED
/*
func (s *Scheduler) generateDailyReports() {
	log.Println("🚀 Starting daily reports generation...")
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/reports/generate-all"
	fullUrl := baseUrl + endpoint

	req, err := http.NewRequest("POST", fullUrl, nil)
	if err != nil {
		log.Printf("Error creating daily reports request: %v", err)
		return
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)

	client := &http.Client{Timeout: 30 * time.Minute} // Longer timeout for report generation
	resp, err := client.Do(req)
	if err != nil {
		log.Printf("Error generating daily reports: %v", err)
		return
	}
	defer resp.Body.Close()

	bodyBytes, _ := io.ReadAll(resp.Body)
	bodyString := string(bodyBytes)

	if resp.StatusCode == 200 {
		log.Printf("✅ Daily reports generation completed: %s", bodyString)
	} else {
		log.Printf("❌ Daily reports generation failed with status %d: %s", resp.StatusCode, bodyString)
	}
}
*/
