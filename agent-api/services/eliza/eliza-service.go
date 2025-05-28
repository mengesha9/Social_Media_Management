package service

import (
	"agentapi/models"
	"fmt"
)

type ElizaService struct {
}

func NewElizaService() *ElizaService {
	return &ElizaService{}
}

func (s *ElizaService) CreateNewAgent(character *models.ElizaV2Character) error {
	fmt.Println("creating new agent", character)
	return nil
}

func (s *ElizaService) StartAgent(agentID string) error {
	fmt.Println("starting agent", agentID)
	return nil
}
