package api

import (
	"agentapi/middleware"
	service "agentapi/services"
	"io"
	"log"
	"net/http"

	"github.com/gorilla/mux"
)

type ToneHandler struct {
	toneService *service.ToneService
}

func NewToneHandler(toneService *service.ToneService) *ToneHandler {
	return &ToneHandler{
		toneService: toneService,
	}
}

// GetToneAnalytics gets tone performance analytics for an agent
func (h *ToneHandler) GetToneAnalytics(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentId := vars["agentId"]

	if agentId == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	timeframe := r.URL.Query().Get("timeframe")
	if timeframe == "" {
		timeframe = "month"
	}

	response, err := h.toneService.GetToneAnalytics(agentId, timeframe)
	if err != nil {
		log.Printf("Failed to get tone analytics: %v", err)
		http.Error(w, "Failed to get tone analytics", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// GetTonePresets gets all tone presets for an agent
func (h *ToneHandler) GetTonePresets(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentId := vars["agentId"]

	if agentId == "" {
		http.Error(w, "Agent ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	response, err := h.toneService.GetTonePresets(agentId)
	if err != nil {
		log.Printf("Failed to get tone presets: %v", err)
		http.Error(w, "Failed to get tone presets", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// CreateTonePreset creates a new tone preset
func (h *ToneHandler) CreateTonePreset(w http.ResponseWriter, r *http.Request) {
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Failed to read request body: %v", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.toneService.CreateTonePreset(body)
	if err != nil {
		log.Printf("Failed to create tone preset: %v", err)
		http.Error(w, "Failed to create tone preset", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// ActivateTonePreset activates a tone preset
func (h *ToneHandler) ActivateTonePreset(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	presetId := vars["presetId"]

	if presetId == "" {
		http.Error(w, "Preset ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Failed to read request body: %v", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.toneService.ActivateTonePreset(presetId, body)
	if err != nil {
		log.Printf("Failed to activate tone preset: %v", err)
		http.Error(w, "Failed to activate tone preset", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// DeleteTonePreset deletes a tone preset
func (h *ToneHandler) DeleteTonePreset(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	presetId := vars["presetId"]

	if presetId == "" {
		http.Error(w, "Preset ID is required", http.StatusBadRequest)
		return
	}

	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	response, err := h.toneService.DeleteTonePreset(presetId)
	if err != nil {
		log.Printf("Failed to delete tone preset: %v", err)
		http.Error(w, "Failed to delete tone preset", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// ApplyToneRecommendations applies recommended tone weights
func (h *ToneHandler) ApplyToneRecommendations(w http.ResponseWriter, r *http.Request) {
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Failed to read request body: %v", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.toneService.ApplyToneRecommendations(body)
	if err != nil {
		log.Printf("Failed to apply tone recommendations: %v", err)
		http.Error(w, "Failed to apply tone recommendations", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

// TrackToneSelection tracks a tone variant selection
func (h *ToneHandler) TrackToneSelection(w http.ResponseWriter, r *http.Request) {
	user := middleware.GetAuthUser(r)
	if user == nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		log.Printf("Failed to read request body: %v", err)
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}

	response, err := h.toneService.TrackToneSelection(body)
	if err != nil {
		log.Printf("Failed to track tone selection: %v", err)
		http.Error(w, "Failed to track tone selection", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.Write(response)
}

