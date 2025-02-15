package config

import (
    "context"
    "encoding/json"
    "fmt"
    "log"
    "os"

    firebase "firebase.google.com/go"
    "cloud.google.com/go/firestore"
    "google.golang.org/api/option"
)

type FirebaseConfig struct {
    ProjectID      string
    PrivateKey     string
    ClientEmail    string
    ClientCertURL  string
}

func LoadFirebaseConfig() *FirebaseConfig {
    return &FirebaseConfig{
        ProjectID:     getEnvOrDefault("FIREBASE_ADMIN_PROJECT_ID", "squib-uniqueid-lskndvsd"),
        PrivateKey:    getEnvOrDefault("FIREBASE_ADMIN_PRIVATE_KEY", "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCXX4vIzhItaxoz\nBYS3NDRWG8Cj+eZ0Gas1n503gdCDI1D0/gqNvoxwn6mhBzPB/xITZ4O5spqF3xts\nWBRK6hn+ig4JZOjxp6Jfwf4GjxDsCz4k+9L5lyaC+Mfhci5ZkHOEf90yDbPtS10U\nFeibB4NDDWjsEN28g3wYW/tcCP4/2R2BJMttlR3n8s+buDq9maEDUUcDXL0Ou86P\nX/sBH8vk+0uWE3yAUQyIjT1g1JL+lXOSXgl9h3QYISaF0ZpywFQ0DewGW21u8os6\nEfmgJuTOZVLhB31O4pLAlJPsBQw6SQrzj19/tOGlq1XwWL04Q9ES+hI/3vhP3Gqo\nxl7VC6VTAgMBAAECggEAQloQVNH3Z881qb22gfOxKTl7BKWK3cNOp++yI12Uv5bg\narNcfutSdh+WZE5a4qNjEfxi4igm0Z2NUL1/D6N0B34OTxHbhem8JAtNxSQ6/6yh\n7eYwgVU+/VP9kZXSOVI3QJInrEQTZWWOhDpiPmpZoC+lmSx/dZ2Q7MCM+re6ctOV\nJhbmRz2E7Sj8GgPVt/MGJtlAIC6BAzNbQCGaVSBXBeaFzSCws/5QqYzms6HlBJCq\nSx5cCAbZ4u/nwmRiB/3bjMUnuUNGtNhBdlyJXxBLdbUuj6PN6icHs0A3bxRMCMR8\nwXJu5GJUVq8YWYC6zvZ+4G1Yp2EM6ks4ZpxUA3ugkQKBgQDFhxK78NWMUM17JM0k\n3Q0OhF1KjkQNnBDp7Q2V53rnuwhC5roWCU1IZGCOJuaSs+jOipeJPwcAelwLJT2T\nt4Y3N6hp7V9gvzGRUGsqr5WNcoixFaRbPjnyb15hE3N6IUsGC4IReUqYpUewuGuO\nOzwnXdI2OaKGsHi+rdXsE/02ywKBgQDELtN4z5CBdqfGGELbYlaRWzt3IQLS4fEe\n1KDiEXdev3zsgo5GB6pnqwkrhNEBnYuH5pMG5KO0ya28Hq0007wL8QvBnWi79NX+\n44L4AeK+MDd0lEjJKiDRD32FHTUM/H9kLfzQxp/2IjINfsfsAOmh9tlgGEscCKH3\nOvGjB37ymQKBgQCscTVbue7UZp5cyU4GxqxlZg0Dz5t9vifN8NORcNqNf2zA6yi9\noDVF48ufjjpxDHtMBRYyDUIRmsDMQiC12txjTEXM5BwGHCQr1mcYht0q9Th8UIaB\n2ZtBGRTt7ss7beFPT7CnjJohFPm3P+k17GShgXjJOhu3NkzTOnOte+3tbQKBgFdp\nid5NldSpmu3AB6IaufnATcmx0sFF3RrgoOK555c2+SGktmHrrnjMk6RpZHs0yGQA\nT8iFfY/jQN8OSBy+rw4fFB7r1SvSVrtggg2hQXd+omb2X0wK0l50aXgzYFzt8JEh\nkIExzzprWCP9NnUonvEEvSx9BpJyIkC3ac07XMwZAoGAE8NCbXT2vvt/9CCMgPa+\n2xykPueb5a12gDniAY442/epFuSlqNvURp51MrsVzDgTndr+CupqvLPcZyHHuAsk\nPPGGd2qXQxwPYY9Q/gjFqy8DD8zyoKdjWiPtQzHCdCnsktZAoCNgUXnvW0Ba5iOZ\nDgi8UegsjB9QO9kMOM5ImHE=\n-----END PRIVATE KEY-----\n"),
        ClientEmail:   getEnvOrDefault("FIREBASE_ADMIN_CLIENT_EMAIL", "firebase-adminsdk-32wp4@squib-uniqueid-lskndvsd.iam.gserviceaccount.com"),
        ClientCertURL: getEnvOrDefault("CLIENT_CERT_URL", "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk-32wp4%40squib-uniqueid-lskndvsd.iam.gserviceaccount.com"),
    }
}

func getEnvOrDefault(key, defaultValue string) string {
    if value := os.Getenv(key); value != "" {
        return value
    }
    return defaultValue
}

func InitializeFirestore(ctx context.Context, config *FirebaseConfig) (*firestore.Client, error) {
    credentials := map[string]interface{}{
        "type":                        "service_account",
        "project_id":                  config.ProjectID,
        "private_key":                 config.PrivateKey,
        "client_email":                config.ClientEmail,
        "client_x509_cert_url":        config.ClientCertURL,
        "auth_uri":                    "https://accounts.google.com/o/oauth2/auth",
        "token_uri":                   "https://oauth2.googleapis.com/token",
        "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
    }

    credentialsJSON, err := json.Marshal(credentials)
    if err != nil {
        return nil, fmt.Errorf("error marshaling credentials: %v", err)
    }

    opt := option.WithCredentialsJSON(credentialsJSON)
    app, err := firebase.NewApp(ctx, &firebase.Config{
        ProjectID: config.ProjectID,
    }, opt)
    if err != nil {
        log.Fatalf("error initializing app: %v\n", err)
        return nil, err
    }

    client, err := app.Firestore(ctx)
    if err != nil {
        log.Fatalf("error getting Firestore client: %v\n", err)
        return nil, err
    }

    return client, nil
} 