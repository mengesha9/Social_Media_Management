#!/bin/bash

# Create the scripts directory if it doesn't exist
mkdir -p scripts

# Install oapi-codegen if not already installed
if ! command -v oapi-codegen &> /dev/null; then
    echo "Installing oapi-codegen..."
    go install github.com/deepmap/oapi-codegen/cmd/oapi-codegen@latest
fi

# Fetch the OpenAPI spec from the Express API
echo "Fetching OpenAPI spec from Express API..."
curl -s http://localhost:8081/api-docs/swagger.json > openapi.yaml

# Check if the curl command was successful
if [ $? -ne 0 ]; then
    echo "Failed to fetch OpenAPI spec. Make sure the Express API is running on port 8081"
    exit 1
fi

# Check if the file contains valid JSON/YAML
if ! grep -q '"openapi":"3.0.0"' openapi.yaml; then
    echo "Error: Invalid OpenAPI spec received. The response might be HTML instead of JSON/YAML"
    echo "Contents of openapi.yaml:"
    cat openapi.yaml
    echo "Make sure the Express API is running and the /api-docs endpoint is accessible"
    exit 1
fi

# Create api directory if it doesn't exist
mkdir -p api

# Generate Go types
echo "Generating Go types..."
oapi-codegen -package types -generate types,client,server openapi.yaml > api/types/types.gen.go

# Clean up
rm openapi.yaml

echo "Done! Types have been generated in api/types/types.gen.go" 