#!/bin/bash

set -e

# --- Configuration ---
ENV_TARGET=${1:-local} # Default to 'local' if not provided
IMAGE_NAME="backend-${ENV_TARGET}:latest"

# --- Metadata ---
# Use 'date' for Linux/macOS. For detailed ISO format usually:
if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
  # Git Bash on Windows
  BUILD_TIME=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
else
  BUILD_TIME=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
fi

GIT_COMMIT=$(git rev-parse --short HEAD)
GIT_BRANCH=$(git rev-parse --abbrev-ref HEAD)

echo "🔧 Building Docker image: ${IMAGE_NAME}"
echo "  - TARGET     : ${ENV_TARGET}"
echo "  - BUILD_TIME : ${BUILD_TIME}"
echo "  - GIT_COMMIT : ${GIT_COMMIT}"
echo "  - GIT_BRANCH : ${GIT_BRANCH}"

# --- Docker build ---
docker build \
  --build-arg ENV_TARGET="${ENV_TARGET}" \
  --build-arg BUILD_TIME="${BUILD_TIME}" \
  --build-arg GIT_COMMIT="${GIT_COMMIT}" \
  --build-arg GIT_BRANCH="${GIT_BRANCH}" \
  -t "${IMAGE_NAME}" .

# --- Run Container ---
CONTAINER_NAME="backend-${ENV_TARGET}"

echo ""
echo "🚀 Preparing to run container: ${CONTAINER_NAME}..."

# Remove existing container if it exists (forcefully to stop if running)
docker rm -f "${CONTAINER_NAME}" 2>/dev/null || true

echo "🚀 Starting container..."
docker run -d -p 3000:3000 --name "${CONTAINER_NAME}" "${IMAGE_NAME}"