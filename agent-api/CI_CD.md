# CI/CD Pipeline for Development Images

This document describes the CI/CD pipeline for automatically building and pushing development Docker images to Docker Hub.

## Overview

When changes are pushed to the `main` branch, GitHub Actions automatically builds and pushes the following development images to Docker Hub:

- `magacek/staging-vector:latest`
- `magacek/staging-scrapper:latest`
- `magacek/staging-squib:latest`
- `magacek/staging-eliza:latest`

Each image is tagged with both `latest` and a version tag in the format `YYYYMMDD-COMMIT_HASH` (e.g., `20230601-a1b2c3d`).

## Versioning

We use a date + commit hash versioning scheme:

- Format: `YYYYMMDD-COMMIT_HASH`
- Example: `20230601-a1b2c3d`

This allows for easy identification of when the image was built and which commit it corresponds to.

## Manual Building and Pushing

If you need to manually build and push the development images, you can use the provided shell script:

```bash
./scripts/build-and-push.sh
```

This script:

1. Checks if Docker is running
2. Verifies you're logged in to Docker Hub
3. Builds all development images with the appropriate platform (linux/amd64)
4. Tags images with both `latest` and a version tag
5. Pushes all images to Docker Hub

## Requirements for Manual Building

- Docker installed and running
- Docker Buildx installed
- Logged in to Docker Hub as `magacek`
- Git repository with proper access

## Using Specific Versions

To use a specific version of the images in your compose file, update the image tags in `compose.dev.yaml`:

```yaml
services:
  vector:
    image: magacek/staging-vector:20230601-a1b2c3d
    # ...

  scrapper:
    image: magacek/staging-scrapper:20230601-a1b2c3d
    # ...

  manager:
    image: magacek/staging-squib:20230601-a1b2c3d
    # ...

  eliza:
    image: magacek/staging-eliza:20230601-a1b2c3d
    # ...
```

## Reverting to Previous Versions

To revert to a previous version, simply update the image tags in your compose file to the desired version.

## GitHub Actions Workflow

The GitHub Actions workflow is defined in `.github/workflows/build-and-push.yml` and includes the following steps:

1. Checkout code
2. Set up Docker Buildx
3. Login to Docker Hub
4. Build and push each image
5. Generate a version tag
6. Tag images with the date-commit version
7. Create and upload a version file as an artifact

## Security Considerations

- Docker Hub credentials are stored as GitHub Secrets
- No sensitive information is included in the images
- All images are built with the appropriate platform (linux/amd64)

## Troubleshooting

If the CI/CD pipeline fails, check the GitHub Actions logs for details. Common issues include:

- Docker Hub authentication failures
- Build failures due to missing dependencies
- Platform compatibility issues

For local builds, ensure you're using the correct Docker Buildx configuration for cross-platform builds.
