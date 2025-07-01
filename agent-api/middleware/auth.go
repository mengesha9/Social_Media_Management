package middleware

import (
	"context"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/golang-jwt/jwt/v5"
)

type AuthUser struct {
	ID    string
	Email string
}

type AuthContextKey string

const AuthUserContextKey AuthContextKey = "authUser"

// adminAuthMiddleware only allows requests from users authenticated with the @heysquib.com email
func AdminAuthMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Get the Authorization header
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			log.Printf("No token provided")
			http.Error(w, "Unauthorized - No token provided", http.StatusUnauthorized)
			return
		}

		// Check if it's a Bearer token
		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			log.Printf("Invalid token format: %v", parts)
			http.Error(w, "Unauthorized - Invalid token format", http.StatusUnauthorized)
			return
		}

		tokenString := parts[1]
		token, err := verifyToken(tokenString)
		if err != nil {
			log.Printf("Error verifying token: %v", err)
			http.Error(w, "Unauthorized - Invalid token", http.StatusUnauthorized)
			return
		}

		// Extract claims
		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok || !token.Valid {
			log.Printf("Invalid token claims: %v", claims)
			http.Error(w, "Unauthorized - Invalid token claims", http.StatusUnauthorized)
			return
		}

		// Create auth user
		authUser := &AuthUser{
			ID:    claims["sub"].(string),
			Email: claims["email"].(string),
		}

		if !strings.HasSuffix(authUser.Email, "@heysquib.com") {
			log.Printf("Unauthorized - Admin only: %v", authUser.Email)
			http.Error(w, "Unauthorized - Admin only", http.StatusUnauthorized)
			return
		}

		// Add user to context
		ctx := context.WithValue(r.Context(), AuthUserContextKey, authUser)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func AuthMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Get the Authorization header
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			log.Printf("No token provided")
			http.Error(w, "Unauthorized - No token provided", http.StatusUnauthorized)
			return
		}

		// Check if it's a Bearer token
		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			log.Printf("Invalid token format: %v", parts)
			http.Error(w, "Unauthorized - Invalid token format", http.StatusUnauthorized)
			return
		}

		tokenString := parts[1]
		token, err := verifyToken(tokenString)
		if err != nil {
			log.Printf("Error verifying token: %v", err)
			http.Error(w, "Unauthorized - Invalid token", http.StatusUnauthorized)
			return
		}

		// Extract claims
		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok || !token.Valid {
			log.Printf("Invalid token claims: %v", claims)
			http.Error(w, "Unauthorized - Invalid token claims", http.StatusUnauthorized)
			return
		}

		// Create auth user
		authUser := &AuthUser{
			ID:    claims["sub"].(string),
			Email: claims["email"].(string),
		}

		// Add user to context
		ctx := context.WithValue(r.Context(), AuthUserContextKey, authUser)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func verifyToken(tokenString string) (*jwt.Token, error) {
	// TODO: Replace with your Supabase JWT secret
	secret := []byte(os.Getenv("SUPABASE_JWT_SECRET"))

	return jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, jwt.ErrSignatureInvalid
		}
		return secret, nil
	})
}

func ElizaAuthMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			http.Error(w, "Unauthorized - No token provided", http.StatusUnauthorized)
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			http.Error(w, "Unauthorized - Invalid token format", http.StatusUnauthorized)
			return
		}

		tokenString := parts[1]
		if tokenString != os.Getenv("ELIZA_SECRET") {
			http.Error(w, "Unauthorized - Invalid token", http.StatusUnauthorized)
			return
		}

		next.ServeHTTP(w, r)
	})
}

func ScraperAuthMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			http.Error(w, "Unauthorized - No token provided", http.StatusUnauthorized)
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			http.Error(w, "Unauthorized - Invalid token format", http.StatusUnauthorized)
			return
		}

		tokenString := parts[1]
		if tokenString != os.Getenv("SCRAPER_SECRET") {
			http.Error(w, "Unauthorized - Invalid token", http.StatusUnauthorized)
			return
		}

		next.ServeHTTP(w, r)
	})
}

// GetAuthUser retrieves the authenticated user from the context
func GetAuthUser(r *http.Request) *AuthUser {
	if user, ok := r.Context().Value(AuthUserContextKey).(*AuthUser); ok {
		return user
	}
	return nil
}
