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
	crmTicker := time.NewTicker(5 * time.Minute) // every 5 mins
	defer analyticsTicker.Stop()
	defer crmTicker.Stop()

	for {
		select {
		case <-analyticsTicker.C:
			s.collectHourlyAnalytics()
		case <-crmTicker.C:
			s.triggerCRMTaskCheck()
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
	
	if resp.StatusCode == http.StatusOK {
		log.Println("✅ CRM task check completed successfully")
	} else {
		// Read response body for more details
		bodyBytes, _ := io.ReadAll(resp.Body)
		bodyString := string(bodyBytes)
		log.Printf("⚠️ CRM task check returned status: %d", resp.StatusCode)
		log.Printf("📝 Response body: %s", bodyString)
		log.Printf("🔧 Request URL: %s", fullUrl)
		log.Printf("🔐 Using Express Secret: %s", s.expressSecret[:10]+"...")
	}
}
