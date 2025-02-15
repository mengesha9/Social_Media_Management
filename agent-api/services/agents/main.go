package agents

import (
	"agentapi/models"
	"agentapi/utils"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httputil"
	"strings"

	"github.com/google/uuid"
)

func StartAgent(id uuid.UUID, config models.Character) error {
	config.ID = utils.Ptr(id.String())
	
	// Ensure arrays are initialized if nil
	if config.Bio == nil {
		config.Bio = []string{}
	}
	if config.Lore == nil {
		config.Lore = []string{}
	}
	if config.MessageExamples == nil {
		config.MessageExamples = [][]models.MessageExample{}
	}
	if config.PostExamples == nil {
		config.PostExamples = []string{}
	}
	if config.Topics == nil {
		config.Topics = []string{}
	}
	if config.Adjectives == nil {
		config.Adjectives = []string{}
	}
	if config.Knowledge == nil {
		config.Knowledge = []string{}
	}
	if config.Plugins == nil {
		config.Plugins = []models.StringPluginPair{}
	}
	if config.Clients == nil {
		config.Clients = []string{}
	}

	// Ensure style is initialized
	if config.Style.All == nil {
		config.Style.All = []string{}
	}
	if config.Style.Chat == nil {
		config.Style.Chat = []string{}
	}
	if config.Style.Post == nil {
		config.Style.Post = []string{}
	}

	by, err := config.ToAgentRunnerFormat()
	if err != nil {
		return fmt.Errorf("failed to convert to agent runner format: %v", err)
	}
	
	log.Printf("agent runner format: %v\n", string(*by))
	r, err := http.Post(fmt.Sprintf("http://eliza:3000/agents/%s", id.String()), "application/json", strings.NewReader(*by))
	if err != nil {
		return err
	}

	b, err := httputil.DumpResponse(r, true)
	if err != nil {
		return err
	}
	log.Printf("resp: %v", string(b))
	return nil
}

type Agent struct {
	ID      string   `json:"id"`
	Name    string   `json:"name"`
	Clients []string `json:"clients"`
}

func GetRunningAgents() (*[]Agent, error) {
	r, err := http.Get("http://eliza:3000/agents")
	if err != nil {
		return nil, err
	}
	var response struct {
		Agents []Agent `json:"agents"`
	}

	data, err := io.ReadAll(r.Body)
	if err != nil {
		log.Fatal(err)
	}

	err = json.Unmarshal(data, &response)
	if err != nil {
		return nil, err
	}

	log.Printf("resp: %v", response)
	return &response.Agents, nil
}

func StopAgent(id uuid.UUID) error {
	client := &http.Client{}
	req, err := http.NewRequest("DELETE", fmt.Sprintf("http://eliza:3000/agents/%s", id.String()), strings.NewReader(""))
	if err != nil {
		return err
	}

	r, err := client.Do(req)
	if err != nil {
		return err
	}

	if r.StatusCode != 200 && r.StatusCode != 204 {
		return fmt.Errorf("status code not OK: %v", r.Status)
	}

	return nil
}

func AgentExists(id uuid.UUID) (*bool, error) {
	return utils.Ptr(false), nil
}

/*
not sure 100% if this is needed but im assuming we want to
store information about the agents such as how long its been
running etc.
*/
func AgentStats() (*models.AgentStats, error) {
	return &models.AgentStats{}, nil
}

type Channel struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type Guild struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type ChannelsResponse struct {
	ID           string  `json:"id"`
	Guilds       []Guild `json:"guilds"`
	ServerCount  int     `json:"serverCount"`
}

type Memory struct {
	ID        string          `json:"id"`
	UserID    string          `json:"userId"`
	AgentID   string          `json:"agentId"`
	CreatedAt string          `json:"createdAt"`
	Content   MemoryContent   `json:"content"`
	Embedding []float64       `json:"embedding"`
	RoomID    string         `json:"roomId"`
	Unique    bool           `json:"unique"`
	Similarity float64       `json:"similarity"`
}

type MemoryContent struct {
	Text         string         `json:"text"`
	Action       *string        `json:"action,omitempty"`
	Source       *string        `json:"source,omitempty"`
	URL          *string        `json:"url,omitempty"`
	InReplyTo    *string        `json:"inReplyTo,omitempty"`
	Attachments  []Attachment   `json:"attachments,omitempty"`
}

type Attachment struct {
	ID          string  `json:"id"`
	URL         string  `json:"url"`
	Title       string  `json:"title"`
	Source      string  `json:"source"`
	Description string  `json:"description"`
	Text        string  `json:"text"`
	ContentType string  `json:"contentType"`
}

func GetAgentChannels(id uuid.UUID) (*ChannelsResponse, error) {
	r, err := http.Get(fmt.Sprintf("http://eliza:3000/agents/%s/channels", id.String()))
	if err != nil {
		return nil, err
	}

	var response ChannelsResponse
	if err := json.NewDecoder(r.Body).Decode(&response); err != nil {
		return nil, err
	}

	return &response, nil
}

func GetAgentMemories(agentID uuid.UUID, roomID uuid.UUID) (*map[string]interface{}, error) {
	r, err := http.Get(fmt.Sprintf("http://eliza:3000/agents/%s/%s/memories", agentID.String(), roomID.String()))
	if err != nil {
		return nil, err
	}

	var response map[string]interface{}
	if err := json.NewDecoder(r.Body).Decode(&response); err != nil {
		return nil, err
	}

	return &response, nil
}
