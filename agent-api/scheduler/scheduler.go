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
	analyticsTicker := time.NewTicker(24 * time.Hour)
	firefliesTicker := time.NewTicker(5 * time.Minute) // every 5 minutes
	crmTicker := time.NewTicker(5 * time.Minute) // every 5 mins
	hubspotSyncTicker := time.NewTicker(5 * time.Minute) // every 5 mins
	defer analyticsTicker.Stop()
	defer firefliesTicker.Stop()
	defer crmTicker.Stop()	
	defer hubspotSyncTicker.Stop()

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

func (s *Scheduler) syncFirefliesData() {
	log.Printf("🔄 Running scheduled Fireflies data sync...")
	
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/crm/fireflies/sync"
	fullUrl := baseUrl + endpoint
	
	// Sync data from the last 60 days by default for scheduled runs
	requestBody := strings.NewReader(`{"daysBack": 60}`)
	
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
	
	if resp.StatusCode == 200 {
		log.Printf("✅ Scheduled Fireflies sync completed successfully")
		log.Printf("📊 Response: %s", bodyString)
	} else {
		log.Printf("❌ Fireflies sync failed with status %d: %s", resp.StatusCode, bodyString)
	}
}

// Pull current contacts and companies from Hubspot and sync to db
func (s *Scheduler) syncHubspotData() {
	log.Printf("🔄 Running scheduled HubSpot data sync...")
	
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
	
	if resp.StatusCode == 200 {
		log.Printf("✅ Scheduled HubSpot sync completed successfully")
		log.Printf("📊 Response: %s", bodyString)
	} else {
		log.Printf("❌ HubSpot sync failed with status %d: %s", resp.StatusCode, bodyString)
	}
}

// TriggerFirefliesSync manually triggers a Fireflies data sync
func (s *Scheduler) TriggerFirefliesSync(daysBack int) error {
	log.Printf("RUNNING TRIGGER FIREFLIES SYNC")
	
	baseUrl := strings.TrimRight(s.expressApiUrl, "/")
	endpoint := "/crm/fireflies/sync"
	fullUrl := baseUrl + endpoint
	
	requestBody := strings.NewReader(fmt.Sprintf(`{"daysBack": %d}`, daysBack))
	
	req, err := http.NewRequest("POST", fullUrl, requestBody)
	if err != nil {
		return fmt.Errorf("error creating Fireflies sync request: %v", err)
	}
	req.Header.Set("X-Express-Secret", s.expressSecret)
	req.Header.Set("Content-Type", "application/json")
	
	client := &http.Client{Timeout: 15 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("error triggering Fireflies sync: %v", err)
	}
	defer resp.Body.Close()
	
	bodyBytes, _ := io.ReadAll(resp.Body)
	bodyString := string(bodyBytes)
	
	if resp.StatusCode == 200 {
		log.Printf("✅ Manual Fireflies sync completed successfully")
		log.Printf("📊 Response: %s", bodyString)
		return nil
	} else {
		return fmt.Errorf("fireflies sync failed with status %d: %s", resp.StatusCode, bodyString)
	}
}
