package agent

import (
	"agentapi/services/agents"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"path/filepath"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
)

func Create(w http.ResponseWriter, r *http.Request) {
	log.Printf("Received create agent request from: %s", r.RemoteAddr)
	agentID := uuid.New()
	var req CreateCharacterRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		log.Printf("Error decoding request body: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	log.Printf("Request body decoded successfully: %+v", req)

	err = agents.StartAgent(agentID, req.CharacterJson)
	if err != nil {
		log.Printf("error starting agent: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	if _, err := w.Write([]byte(agentID.String())); err != nil {
		log.Printf("Error writing response: %v", err)
		http.Error(w, "Error writing response", http.StatusInternalServerError)
		return
	}
}

func Delete(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id, ok := vars["id"]
	if !ok {
		log.Printf("id not provided")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	uid, err := uuid.Parse(id)
	if err != nil {
		log.Printf("error parsing id as UUID: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	err = agents.StopAgent(uid)
	if err != nil {
		log.Printf("error stopping agent: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}

func Edit(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
}

func GetSingleAgent(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
}

func GetAllAgents(w http.ResponseWriter, r *http.Request) {
	runningAgents, err := agents.GetRunningAgents()
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	b, err := json.Marshal(runningAgents)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	if _, err := w.Write(b); err != nil {
		log.Printf("Error writing response: %v", err)
		http.Error(w, "Error writing response", http.StatusInternalServerError)
		return
	}
}

func GetStorage(w http.ResponseWriter, r *http.Request) {
	uploadDir := filepath.Join("data", "characters")
	files, err := os.ReadDir(uploadDir)
	if err != nil {
		if os.IsNotExist(err) {
			// If directory doesn't exist, return empty list
			json.NewEncoder(w).Encode(map[string][]string{"files": {}})
			return
		}
		log.Printf("error reading directory: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	fileNames := make([]string, 0)
	for _, file := range files {
		if !file.IsDir() {
			fileNames = append(fileNames, file.Name())
		}
	}

	json.NewEncoder(w).Encode(map[string][]string{"files": fileNames})
}

func GetAgentChannels(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id, ok := vars["id"]
	if !ok {
		log.Printf("id not provided")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	uid, err := uuid.Parse(id)
	if err != nil {
		log.Printf("error parsing id as UUID: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	channels, err := agents.GetAgentChannels(uid)
	if err != nil {
		log.Printf("error getting agent channels: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(channels)
}

func GetAgentMemories(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	agentID, ok := vars["agentId"]
	if !ok {
		log.Printf("agentId not provided")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	roomID, ok := vars["roomId"]
	if !ok {
		log.Printf("roomId not provided")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	agentUID, err := uuid.Parse(agentID)
	if err != nil {
		log.Printf("error parsing agentId as UUID: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	roomUID, err := uuid.Parse(roomID)
	if err != nil {
		log.Printf("error parsing roomId as UUID: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	memories, err := agents.GetAgentMemories(agentUID, roomUID)
	if err != nil {
		log.Printf("error getting agent memories: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(memories)
}

func Stop(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id, ok := vars["id"]
	if !ok {
		log.Printf("id not provided")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	uid, err := uuid.Parse(id)
	if err != nil {
		log.Printf("error parsing id as UUID: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	err = agents.StopAgent(uid)
	if err != nil {
		log.Printf("error stopping agent: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(map[string]bool{"success": true})
}

func Update(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	id, ok := vars["id"]
	if !ok {
		log.Printf("id not provided")
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	uid, err := uuid.Parse(id)
	if err != nil {
		log.Printf("error parsing id as UUID: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}

	// First stop the existing agent if it exists
	err = agents.StopAgent(uid)
	if err != nil {
		// We'll continue even if stop fails - the agent might not exist
		log.Printf("note: error stopping agent (might not exist): %v", err)
	}

	// Parse the new character configuration
	var req CreateCharacterRequest
	err = json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		log.Printf("Error decoding request body: %v", err)
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	log.Printf("Request body decoded successfully: %+v", req)

	// Start the agent with the new configuration
	err = agents.StartAgent(uid, req.CharacterJson)
	if err != nil {
		log.Printf("error starting agent: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}

	// Return the agent ID and character config
	response := map[string]interface{}{
		"id":        uid.String(),
		"character": req.CharacterJson,
	}
	json.NewEncoder(w).Encode(response)
}
