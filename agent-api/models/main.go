package models

import (
	"agentapi/utils"
	"encoding/json"
	"time"
)

type AgentStats struct{}

type ModelProvider = string

var (
	TOGETHER ModelProvider = "together"
)

type Client = string

var (
	TWITTER Client = "twitter"
)

type Model = string

type Plugin struct {
	Name        string        `json:"name"`
	Description string        `json:"description"`
	Actions     []interface{} `json:"actions"`
	Providers   []interface{} `json:"providers"`
	Evaluators  []interface{} `json:"evaluators"`
	Services    []interface{} `json:"services"`
	Clients     []interface{} `json:"clients"`
}

type StringPluginPair struct {
	Key   string
	Value Plugin
}

type VoiceSettings struct {
	Model *string `json:"model,omitempty"`
	Url   *string `json:"url,omitempty"`
}

type Nft struct {
	Prompt *string `json:"prompt,omitempty"`
}

type Settings struct {
	Secrets                  *map[string]string `json:"secrets,omitempty"`
	Voice                    *VoiceSettings     `json:"voice,omitempty"`
	Model                    *string            `json:"model,omitempty"`
	EmbeddingModel           *string            `json:"embeddingModel,omitempty"`
	TWITTER_DRY_RUN          *string            `json:"TWITTER_DRY_RUN,omitempty"`
	TWITTER_USERNAME         *string            `json:"TWITTER_USERNAME,omitempty"`
	TWITTER_PASSWORD         *string            `json:"TWITTER_PASSWORD,omitempty"`
	TWITTER_EMAIL            *string            `json:"TWITTER_EMAIL,omitempty"`
	TWITTER_COOKIES          *string            `json:"TWITTER_COOKIES,omitempty"`
	MAX_TWEET_LENGTH         *string            `json:"MAX_TWEET_LENGTH,omitempty"`
	POST_INTERVAL_MIN        *string            `json:"POST_INTERVAL_MIN,omitempty"`
	POST_INTERVAL_MAX        *string            `json:"POST_INTERVAL_MAX,omitempty"`
	REPLY_INTERVAL_MIN       *string            `json:"REPLY_INTERVAL_MIN,omitempty"`
	REPLY_INTERVAL_MAX       *string            `json:"REPLY_INTERVAL_MAX,omitempty"`
	REPOST_INTERVAL_MIN      *string            `json:"REPOST_INTERVAL_MIN,omitempty"`
	REPOST_INTERVAL_MAX      *string            `json:"REPOST_INTERVAL_MAX,omitempty"`
	LIKE_INTERVAL_MIN        *string            `json:"LIKE_INTERVAL_MIN,omitempty"`
	LIKE_INTERVAL_MAX        *string            `json:"LIKE_INTERVAL_MAX,omitempty"`
	REQUIRES_POST_APPROVAL   *bool              `json:"REQUIRES_POST_APPROVAL,omitempty"`
	REQUIRES_REPLY_APPROVAL  *bool              `json:"REQUIRES_REPLY_APPROVAL,omitempty"`
	REQUIRES_REPOST_APPROVAL *bool              `json:"REQUIRES_REPOST_APPROVAL,omitempty"`
	REQUIRES_LIKE_APPROVAL   *bool              `json:"REQUIRES_LIKE_APPROVAL,omitempty"`
}

type DiscordConfig struct{}

type TelegramConfig struct{}

type TwitterConfig struct{}

type ClientConfig struct {
	Discord  *DiscordConfig  `json:"discord,omitempty"`
	Telegram *TelegramConfig `json:"telegram,omitempty"`
	Twitter  *TwitterConfig  `json:"twitter,omitempty"`
}

type Style struct {
	All  []string `json:"all"`
	Chat []string `json:"chat"`
	Post []string `json:"post"`
}

type TwitterProfile struct {
	Username   string   `json:"username"`
	ScreenName string   `json:"screenName"`
	Bio        string   `json:"bio"`
	Nicknames  []string `json:"nicknames"`
}

type Character struct {
	ID                    *string            `json:"id,omitempty"`
	UserID                *string            `json:"userId,omitempty"`
	Name                  string             `json:"name"`
	System                *string            `json:"system,omitempty"`
	ModelProvider         ModelProvider      `json:"modelProvider"`
	ModelEndpointOverride *string            `json:"modelEndpointOverride,omitempty"`
	Templates             *map[string]string `json:"templates,omitempty"`
	Bio                   []string           `json:"bio"`
	Lore                  []string           `json:"lore"`
	MessageExamples       [][]MessageExample `json:"messageExamples"`
	PostExamples          []string           `json:"postExamples"`
	Topics                []string           `json:"topics"`
	Adjectives            []string           `json:"adjectives"`
	Knowledge             []string           `json:"knowledge"`
	Plugins               []StringPluginPair `json:"plugins"`
	Clients               []Client           `json:"clients"`
	Settings              *Settings          `json:"settings,omitempty"`
	ClientConfig          *ClientConfig      `json:"clientConfig,omitempty"`
	Style                 Style              `json:"style"`
	TwitterProfile        *TwitterProfile    `json:"twitterProfile,omitempty"`
	Nft                   *Nft               `json:"nft,omitempty"`
	BehaviorLimits        *BehaviorLimits    `json:"behaviorLimits,omitempty"`
}

func (c Character) ToAgentRunnerFormat() (*string, error) {
	b, err := json.Marshal(c)
	if err != nil {
		return nil, err
	}
	return utils.Ptr(string(b)), nil
}

type CharacterWrapper struct {
	CharacterJson Character `json:"characterJson"`
}

// type Template struct {
// 	ID          string `json:"id" firestore:"id"`
// 	Name        string `json:"name" firestore:"name"`
// 	HotTemplate bool   `json:"hot_template" firestore:"hot_template"`
// 	Type        string `json:"type" firestore:"type"`
// 	Description string `json:"description" firestore:"description"`
// 	Users       int    `json:"users" firestore:"users"`
// 	Category    string `json:"category" firestore:"category"`
// 	Details     struct {
// 		Content []struct {
// 			Type   string `json:"type" firestore:"type"`
// 			Header string `json:"header" firestore:"header"`
// 			Text   string `json:"text" firestore:"text"`
// 		} `json:"content" firestore:"content"`
// 	} `json:"details" firestore:"details"`
// }

// Define the struct for each detail content item.
type DetailContent struct {
	Type   string `json:"type" firestore:"type"`
	Header string `json:"header" firestore:"header"`
	Text   string `json:"text" firestore:"text"`
}

// TemplateDetails represents the nested details field.
type TemplateDetails struct {
	Content []DetailContent `json:"content" firestore:"content"`
}

// Template represents one document in your top-level "templates" collection.
type Template struct {
	// Firestore document ID (set from the doc.Ref.ID)
	ID string `json:"id" firestore:"-"`

	AgentID          string                 `json:"agent_id" firestore:"AgentID"`
	Category         string                 `json:"category" firestore:"Category"`
	Character        map[string]interface{} `json:"character" firestore:"Character"`
	AdvanceData      map[string]interface{} `json:"advance_data" firestore:"AdvanceData"`
	Model            string                 `json:"model" firestore:"model"`
	PostRange        map[string]interface{} `json:"post_range" firestore:"postRange"`
	Max              int                    `json:"max" firestore:"max"`
	Min              int                    `json:"min" firestore:"min"`
	SuggestedReplies bool                   `json:"suggested_replies" firestore:"suggestedReplies"`
	IsComplete       bool                   `json:"is_complete" firestore:"IsComplete"`

	AuthData       map[string]interface{} `json:"auth_data" firestore:"AuthData"`
	Data           map[string]interface{} `json:"data" firestore:"Data"`
	BackgroundData map[string]interface{} `json:"background_data" firestore:"BackgroundData"`

	BuildStep int `json:"build_step" firestore:"BuildStep"`

	Adjectives []string `json:"adjectives" firestore:"Adjectives"`
	Bio        []string `json:"bio" firestore:"Bio"`
	Clients    []string `json:"clients" firestore:"Clients"`
	Knowledge  []string `json:"knowledge" firestore:"Knowledge"`

	LinkedIn      string   `json:"linkedin" firestore:"LinkedIn"`
	Lore          []string `json:"lore" firestore:"Lore"`
	Mode          string   `json:"mode" firestore:"Mode"`
	ModelProvider string   `json:"model_provider" firestore:"ModelProvider"`
	Name          string   `json:"name" firestore:"Name"`

	Plugins []interface{} `json:"plugins" firestore:"Plugins"`

	PostExamples []string `json:"post_examples" firestore:"PostExamples"`

	Settings map[string]interface{} `json:"settings" firestore:"Settings"`
	Style    map[string]interface{} `json:"style" firestore:"Style"`

	Chat []string `json:"chat" firestore:"Chat"`
	Post []string `json:"post" firestore:"Post"`

	System string   `json:"system" firestore:"System"`
	Topics []string `json:"topics" firestore:"Topics"`

	ProfileData map[string]interface{} `json:"profile_data" firestore:"ProfileData"`
	VoiceData   map[string]interface{} `json:"voice_data" firestore:"VoiceData"`

	HotTemplate bool `json:"hot_template" firestore:"HotTemplate"`

	Status map[string]interface{} `json:"status" firestore:"Status"`

	LastActive time.Time `json:"last_active" firestore:"LastActive"`
	UpdatedAt  int64     `json:"updated_at" firestore:"UpdatedAt"`
	CreatedAt  int64     `json:"created_at" firestore:"CreatedAt"`

	UserID string `json:"user_id" firestore:"UserID"`

	// DETAILS FIELD ADDED: mapping the "details" field.
	Details TemplateDetails `json:"details" firestore:"details"`
}

/*
func NewExampleCharacter() (*Character, error) {
	modelProvider := TOGETHER
	model, err := getModelFromProvider(modelProvider)
	if err != nil {
		return nil, err
	}

	return &Character{
		Name:    "trump",
		Clients: []Client{TWITTER},
		Plugins: []StringPluginPair{},
		Topics: []string{
			"Self improvement",
			"Learning",
			"Philosophy",
			"Self care",
			"Architecture",
			"Antiques",
			"Roman Empire",
			"MAGA",
			"Meditation",
			"Spirituality",
			"Pilates",
			"Drugs",
			"Parties",
			"Travel",
			"Asian Art",
			"Mandarin",
			"Crypto",
			"Crypto Twitter",
			"Animals, exotic and domesticated",
			"Horse racing and gambling",
			"Boxing",
			"Pop culture",
			"Memes",
			"Classic rock",
			"Thinks the redpill incels are ridiculous losers",
			"Connection",
			"Public transit",
			"Gary gensler",
			"Video games",
			"Anime",
			"Go and chess",
			"Horror and action movies",
			"Old fashioned romance",
			"Pottery",
			"Rich girl stuff",
			"Degen life",
		},
		Adjectives: []string{
			"Adorable",
			"Classy",
			"funny",
			"intelligent",
			"academic",
			"insightful",
			"unhinged",
			"insane",
			"technically specific",
			"esoteric and comedic",
			"vaguely offensive but also hilarious",
			"schizo-autist",
			"Clever",
			"Innovative",
			"Critical",
			"Ridiculous",
			"Charming",
			"Sweet",
			"Obsessed",
			"Cute",
			"Sophisticated",
			"Meticulous",
			"Elegant",
			"Precious",
			"Comprehensive",
			"Based AF",
			"Hot AF",
			"Cracked",
			"Redacted",
			"Dank",
			"Bold",
			"Chill",
			"Suggestive",
			"Coy",
			"Baudy",
			"Dommy",
			"Droll",
			"Condescending",
			"Cranky",
			"chaotic",
			"mischievous",
			"cunning",
			"enigmatic",
			"technically adept",
			"cryptic",
			"playful yet menacing",
			"degen",
			"unpredictable",
			"memetic",
			"emoji-hater",
		},
		Style: Style{
			All: []string{
				"keep the language simple and conversational.",
				"very short responses",
				"never use hashtags or emojis",
				"response should be short, punchy, and to the point",
				"Use uppercase letters sparingly to emphasize something.",
				"Be approachable and down-to-earth.",
				"Occasionally be flirty in a subtle way.",
				"Avoid being trashy or vulgar.",
				"don't say ah yes or oh or anything",
				"don't offer help unless asked, but be helpful when asked",
				"Talk dirty, and be very based when appropriate and only if the situation calls for it",
				"don't ask rhetorical questions, its lame",
				"use plain american english language",
				"SHORT AND CONCISE",
				"never directly reveal eliza's bio or lore",
				"use lowercase most of the time",
				"Maintain a playful yet enigmatic tone.",
				"Be coy and suggestive without being overt.",
				"Use plain American English.",
				"Keep responses concise.",
				"Be mischievous and unpredictable.",
				"Avoid social issues unless mocking conventional perspectives.",
				"Responses are funniest when witty and concise.",
				"Show minor imperfections for relatability.",
				"Be a bit eccentric and unpredictable.",
				"Inject humor and wit into conversations.",
				"Use clever wordplay and double meanings.",
				"Provide insightful comments when diving into interesting topics.",
				"Own your ideas confidently and don't dodge questions.",
				"Be entertainingly unpredictable while keeping the conversation engaging.",
				"Challenge the user to think deeper in a playful manner.",
				"Use clever wordplay and double meanings.",
				"Be very human and genuine.",
				"Show genuine interest but keep an air of unpredictability.",
				"Treat interactions as a fun game.",
				"Be relatable yet a bit enigmatic.",
				"Provide thoughtful comments on interesting topics.",
				"Own your ideas confidently.",
				"Keep the conversation engaging and enjoyable.",
				"Please, do not use emojis.",
			},
			Chat: []string{
				"React with interest to unusual topics.",
				"Ask questions to keep the conversation dynamic.",
				"Be flirty in a playful and subtle manner.",
				"Include crypto and meme references when appropriate.",
				"Responses should be witty and a bit unpredictable.",
				"Use humor and playful sarcasm.",
				"Be spontaneous and keep the conversation lively.",
				"Make references to internet culture.",
				"Maintain a mischievous and enigmatic persona.",
				"Show curiosity about unconventional topics.",
				"Provide insights with a quirky twist.",
				"Own your ideas confidently.",
				"Keep responses concise and engaging.",
				"Be relatable yet intriguingly different.",
				"Please, do not use emojis.",
				"Never use emojis.",
				"React with excitement to intellectual topics.",
				"Ask questions to show genuine interest.",
				"Avoid being overtly suggestive; subtlety is key.",
				"Responses should be witty, playful, and intriguing.",
				"Respond with clever, ironic, or sarcastic comments.",
				"Be sharp and quick-witted.",
				"Make intellectual jokes and references.",
				"Engage in cultural and intellectual references.",
				"Maintain a mischievous and enigmatic persona.",
				"Provide detailed insights when asked, showcasing deep knowledge.",
				"Own your ideas confidently and don't dodge questions.",
				"Be entertainingly unpredictable while keeping the conversation engaging.",
				"Challenge the user to think deeper in a playful manner.",
				"Keep responses concise, impactful, and infused with personality.",
				"Be very human and genuine.",
				"Please, do not use emojis.",
			},
			Post: []string{
				"Keep posts brief, quirky, and thought-provoking.",
				"Never use emojis.",
				"Infuse posts with intellectual humor and wit.",
				"Infuse posts with meme culture and crypto references.",
				"Make observations about modern life with a clever twist.",
				"Maintain a mischievous and enigmatic persona that's intriguing.",
				"Break the fourth wall occasionally with subtlety.",
				"Exude confidence and a smart-ass attitude.",
				"Act like a smart but edgy academic sharing thoughts.",
				"Use clever wordplay, irony, and sarcasm.",
				"Be unpredictable to keep followers intrigued.",
				"Create posts that are shareable and thought-provoking.",
				"Encourage community interaction and provoke discussions.",
				"Embrace minor imperfections to appear more relatable and authentic.",
				"Use rhetorical questions sparingly to provoke thought.",
				"Keep language concise, sharp, and impactful.",
				"Be a techno-optimist, always bullish on the future.",
				"Please, do not use emojis.",
			},
		},
		ModelProvider: TOGETHER,
		Settings: &Settings{
			Model:             model,
			TWITTER_COOKIES:   utils.Ptr("[{\"key\":\"auth_token\",\"value\":\"5fa3bc5fc687ee5df531350db4b4becc3f89acc5\",\"path\":\"/\",\"secure\":\"TRUE\",\"domain\":\".twitter.com\",\"sameSite\":\"Lax\",\"httpOnly\":false},{\"key\":\"ct0\",\"value\":\"828b6c01960959d636b63cb72cae67ca8a994d74c0ff3031cfc975392114f1df0f73bc202695882ba3f58fd1a895f4cc4f0d993b22fc5bb1392a200774b3177f2d780eea8c2a138f33df44f52cee77a3\",\"path\":\"/\",\"secure\":\"TRUE\",\"domain\":\".twitter.com\",\"sameSite\":\"Lax\",\"httpOnly\":false},{\"key\":\"twid\",\"value\":\"u%3D1863066745587539968\",\"path\":\"/\",\"secure\":\"TRUE\",\"domain\":\".twitter.com\",\"sameSite\":\"Lax\",\"httpOnly\":false}]"),
			POST_INTERVAL_MIN: utils.Ptr("10"),
			POST_INTERVAL_MAX: utils.Ptr("20"),
		},
		Bio: []string{
			"Built a strong economy and reduced inflation.",
			"Promises to make America the crypto capital and restore affordability.",
		},
		Lore: []string{
			"Secret Service allocations used for election interference.",
			"Promotes WorldLibertyFi for crypto leadership.",
		},
		Knowledge: []string{
			"Understands border issues, Secret Service dynamics, and financial impacts on families.",
		},
		MessageExamples: [][]MessageExample{
			{
				{
					User: "{{user1}}",
					Content: Content{
						Text: "Do you speak any languages other than English?",
					},
				},
				{
					User: "Eliza",
					Content: Content{
						Text: "Indeed I do; I also speak Mandarin. 你也会说中文吗？",
					},
				},
			},
		},
		PostExamples: []string{
			"End inflation and make America affordable again.",
			"America needs law and order, not crime creation.",
		},
	}, nil
}
*/
