package client

import (
	"context"
	"fmt"
	"net/http"
	"os"

	api "agentapi/api/types"

	"github.com/google/uuid"
)

type Client struct {
	apiClient *api.ClientWithResponses
}

func NewClient() (*Client, error) {
	baseURL := os.Getenv("EXPRESS_API_URL")
	if baseURL == "" {
		baseURL = "http://express-api:8081"
	}

	httpClient := &http.Client{}
	apiClient, err := api.NewClientWithResponses(baseURL, api.WithHTTPClient(httpClient))
	if err != nil {
		return nil, fmt.Errorf("failed to create API client: %w", err)
	}

	return &Client{
		apiClient: apiClient,
	}, nil
}

// GetUser fetches a user by ID from the Express API
func (c *Client) GetUser(ctx context.Context, userID string) (*api.User, error) {
	uid, err := uuid.Parse(userID)
	if err != nil {
		return nil, fmt.Errorf("invalid user ID: %w", err)
	}

	resp, err := c.apiClient.GetUsersGetIdWithResponse(ctx, uid)
	if err != nil {
		return nil, fmt.Errorf("failed to get user: %w", err)
	}

	if resp.JSON200 == nil {
		return nil, fmt.Errorf("unexpected response: %s", resp.Status())
	}

	return resp.JSON200, nil
}

func (c *Client) GetAgent(ctx context.Context, agentID string) (*api.Agent, error) {
	uid, err := uuid.Parse(agentID)
	if err != nil {
		return nil, fmt.Errorf("invalid agent ID: %w", err)
	}

	resp, err := c.apiClient.GetAgentsGetIdWithResponse(ctx, uid)
	if err != nil {
		return nil, fmt.Errorf("failed to get agent: %w", err)
	}

	if resp.JSON200 == nil {
		return nil, fmt.Errorf("unexpected response: %s", resp.Status())
	}

	return resp.JSON200, nil
}

func (c *Client) GetAllAgentUsernames(ctx context.Context) (*[]api.AgentUsernames, error) {
	resp, err := c.apiClient.GetAgentsGetUsernamesWithResponse(ctx)
	if err != nil {
		return nil, fmt.Errorf("failed to get all agents: %w", err)
	}

	if resp.JSON200 == nil {
		return nil, fmt.Errorf("unexpected response: %s", resp.Status())
	}

	return resp.JSON200, nil
}

func (c *Client) UpdateAgentAnalytics(ctx context.Context, agentID string, data api.PostAnalyticsUpdateTableAgentIdJSONRequestBody) error {
	uid, err := uuid.Parse(agentID)
	if err != nil {
		return fmt.Errorf("invalid agent ID: %w", err)
	}

	resp, err := c.apiClient.PostAnalyticsUpdateTableAgentIdWithResponse(ctx, uid, data)
	if err != nil {
		return fmt.Errorf("failed to update analytics table: %w", err)
	}

	if resp.JSON200 == nil {
		return fmt.Errorf("unexpected response: %s", resp.Status())
	}

	return nil
}

func (c *Client) UpdateSingleAgentMetric(ctx context.Context, agentID string, operationType string) error {
	uid, err := uuid.Parse(agentID)
	if err != nil {
		return fmt.Errorf("invalid agent ID: %w", err)
	}

	data := struct {
		OperationType string `json:"operationType"`
	}{
		OperationType: operationType,
	}

	resp, err := c.apiClient.PostAnalyticsUpdateMetricAgentIdWithResponse(ctx, uid, data)
	if err != nil {
		return fmt.Errorf("failed to update analytics table: %w", err)
	}

	if resp.JSON200 == nil {
		return fmt.Errorf("unexpected response: %s", resp.Status())
	}

	return nil
}
