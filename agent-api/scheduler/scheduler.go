package scheduler

import (
	"fmt"
	"net/http"
	"time"
)

type Scheduler struct {
	stopChan chan struct{}
}

func NewScheduler() *Scheduler {
	return &Scheduler{
		stopChan: make(chan struct{}),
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
	defer analyticsTicker.Stop()

	for {
		select {
		case <-analyticsTicker.C:
			s.collectHourlyAnalytics()
		case <-s.stopChan:
			return
		}
	}
}

func (s *Scheduler) collectHourlyAnalytics() {
	_, err := http.Post("http://express-api:8081/analytics/daily-analytics", "application/json", nil)
	if err != nil {
		fmt.Println("Error sending request to express api: ", err)
		return
	}
}
