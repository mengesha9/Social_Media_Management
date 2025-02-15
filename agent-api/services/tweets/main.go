package tweets

import (
	"agentapi/api/agent"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/google/uuid"
)

type ReplyToMetadata struct {
	TweetID   string `firestore:"tweetId"`
	Content   string `firestore:"content"`
	Author    string `firestore:"author"`
	URL       string `firestore:"url"`
}

type PendingTweet struct {
	AgentID   string    `firestore:"agentId"`
	Content   string    `firestore:"content"`
	Type      string    `firestore:"type"`
	Status    string    `firestore:"status"`
	CreatedAt time.Time `firestore:"createdAt"`
	AgentName string    `firestore:"agentName"`
	Metadata  struct {
		TwitterUsername string          `firestore:"twitterUsername"`
		ReplyTo         *ReplyToMetadata `firestore:"replyTo,omitempty"`
	} `firestore:"metadata"`

	TweetID  string    `firestore:"tweetId,omitempty"`
	TweetURL string    `firestore:"tweetUrl,omitempty"`
	PostedAt time.Time `firestore:"postedAt,omitempty"`
}

var firestoreClient *firestore.Client

func Init(client *firestore.Client) {
	firestoreClient = client
}

func CreatePendingTweet(tweetID uuid.UUID, req agent.CreatePendingTweetRequest) error {
	var replyTo *ReplyToMetadata
	if req.Metadata.ReplyTo != nil {
		replyTo = &ReplyToMetadata{
			TweetID: req.Metadata.ReplyTo.TweetID,
			Content: req.Metadata.ReplyTo.Content,
			Author:  req.Metadata.ReplyTo.Author,
			URL:     req.Metadata.ReplyTo.URL,
		}
	}

	tweet := PendingTweet{
		AgentID:   req.AgentID,
		Content:   req.Content,
		Type:      req.Type,
		Status:    "pending",
		CreatedAt: time.Now(),
		Metadata: struct {
			TwitterUsername string          `firestore:"twitterUsername"`
			ReplyTo         *ReplyToMetadata `firestore:"replyTo,omitempty"`
		}{
			TwitterUsername: req.Metadata.TwitterUsername,
			ReplyTo:         replyTo,
		},
	}

	fmt.Printf("Creating pending tweet with ID %s for agent %s\n", tweetID.String(), req.AgentID)
	
	ctx := context.Background()
	docRef := firestoreClient.Collection("agent").Doc(req.UserID).Collection("agents").Doc(req.AgentID).Collection("actions").Doc(tweetID.String())
	
	_, err := docRef.Set(ctx, tweet)
	if err != nil {
		return err
	}

	return nil
}


func ApprovePendingTweet(tweetID uuid.UUID, userID string, agentID string) error {
	ctx := context.Background()
	docRef := firestoreClient.Collection("agent").Doc(userID).Collection("agents").Doc(agentID).Collection("actions").Doc(tweetID.String())

	data, err := docRef.Get(ctx)
	if err != nil {
		return fmt.Errorf("tweet not found")
	}

	var tweet PendingTweet
	if err := data.DataTo(&tweet); err != nil {
		return fmt.Errorf("error parsing tweet data: %v", err)
	}

	// Check if tweet is older than 24 hours
	if time.Since(tweet.CreatedAt) > 24*time.Hour {
		return fmt.Errorf("tweet has expired - tweets can only be approved within 24 hours")
	}

	jsonData, err := json.Marshal(data.Data())
	if err != nil {
		return fmt.Errorf("error marshaling tweet data: %v", err)
	}

	fmt.Printf("Sending tweet data to Eliza: %s\n", string(jsonData))

	elizaResp, err := http.Post("http://eliza:3000/approve/tweet", "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		return fmt.Errorf("error sending tweet to Eliza: %v", err)
	}
	defer elizaResp.Body.Close()

	if elizaResp.StatusCode != 200 {
		return fmt.Errorf("error response from Eliza: %d", elizaResp.StatusCode)
	}

	var respBody struct {
		TweetId string `json:"tweetId"`
	}
	if err := json.NewDecoder(elizaResp.Body).Decode(&respBody); err != nil {
		return fmt.Errorf("error decoding Eliza response: %v", err)
	}

	_, err = docRef.Update(ctx, []firestore.Update{
		{Path: "status", Value: "posted"},
		{Path: "tweetId", Value: respBody.TweetId},
	})
	if err != nil {
		return fmt.Errorf("error updating tweet status: %v", err)
	}

	return nil
}


func GetTweetStatus(tweetID uuid.UUID, userID string, agentID string) (string, error) {
	fmt.Printf("Getting status for tweet %s\n", tweetID.String())
	
	tweetDoc, err := firestoreClient.Collection("agent").Doc(userID).Collection("agents").Doc(agentID).Collection("actions").Doc(tweetID.String()).Get(context.Background())
	if err != nil {

		return "", fmt.Errorf("tweet not found")
	}


	var tweet PendingTweet
	if err := tweetDoc.DataTo(&tweet); err != nil {
		return "", fmt.Errorf("error parsing tweet data: %v", err)
	}

	fmt.Printf("Found tweet with status %s\n", tweet.Status)
	return tweet.Status, nil
}

func UpdateTweetPosted(tweetID uuid.UUID, userID string, agentID string, postedTweetID, tweetURL string) error {
	fmt.Printf("Updating tweet %s as posted\n", tweetID.String())
	
	tweetRef := firestoreClient.Collection("agent").Doc(userID).Collection("agents").Doc(agentID).Collection("actions").Doc(tweetID.String())
	_, err := tweetRef.Get(context.Background())
	if err != nil {
		return fmt.Errorf("tweet not found")
	}

	_, err = tweetRef.Update(context.Background(), []firestore.Update{
		{Path: "status", Value: "posted"},
		{Path: "tweetId", Value: postedTweetID},
		{Path: "tweetUrl", Value: tweetURL},
		{Path: "postedAt", Value: time.Now()},
	})
	return err
}

func ListenForTweetUpdates(tweetID uuid.UUID, userID string, agentID string, statusCallback func(status string) error) error {
	fmt.Printf("Setting up listener for tweet %s\n", tweetID.String())
	
	ctx := context.Background()
	
	docRef := firestoreClient.Collection("agent").Doc(userID).Collection("agents").Doc(agentID).Collection("actions").Doc(tweetID.String())
	
	iter := docRef.Snapshots(ctx)
	defer iter.Stop()

	for {
		snap, err := iter.Next()
		
		if err != nil {
			fmt.Printf("Error getting next snapshot: %v\n", err)
			return err
		}

		if !snap.Exists() {
			fmt.Printf("Tweet document no longer exists: %s\n", tweetID.String())
			return fmt.Errorf("tweet document not found")
		}

		var tweet PendingTweet
		if err := snap.DataTo(&tweet); err != nil {
			fmt.Printf("Error parsing tweet data: %v\n", err)
			continue
		}

		if tweet.Status == "approved" || tweet.Status == "rejected" {
			if err := statusCallback(tweet.Status); err != nil {
				fmt.Printf("Error in status callback: %v\n", err)
			}
			return nil 
		}

		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
			continue
		}
	}
} 

func AddAction(tweetID string, userID string, agentID string, req agent.AddActionRequest) error {
	fmt.Printf("Adding action to tweet %s\n", tweetID)
	
	actionID := uuid.New()
	
	action := map[string]interface{}{
		"type": req.ActionType,
		"tweetId": tweetID,
		"tweetAuthor": req.TweetAuthor,
		"tweetText": req.TweetText,
		"tweetUrl": req.TweetURL,
		"createdAt": time.Now(),
	}

	_, err := firestoreClient.Collection("agent").Doc(userID).Collection("agents").Doc(agentID).Collection("actions").Doc(actionID.String()).Set(context.Background(), action)

	if err != nil {
		return fmt.Errorf("failed to create action document: %v", err)
	}

	return nil
}   
