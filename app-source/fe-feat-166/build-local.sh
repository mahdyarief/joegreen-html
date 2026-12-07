#!/bin/bash
set -e

# Configuration
IMAGE_NAME="joe-green-fe:local"
CONTAINER_NAME="joe-green-fe-local"
PORT=8080
ENV_TARGET="local"

echo "🚀 Starting local build process..."

# 1. Build the Docker image
echo "🔨 Building Docker image: $IMAGE_NAME with target: $ENV_TARGET"
docker build --build-arg ENV_TARGET=$ENV_TARGET -t $IMAGE_NAME .

# 2. Stop and remove existing container if it exists
if [ "$(docker ps -aq -f name=$CONTAINER_NAME)" ]; then
    echo "🛑 Stopping and removing existing container: $CONTAINER_NAME"
    docker rm -f $CONTAINER_NAME
fi

# 3. Run the new container
echo "▶️  Running container on http://localhost:$PORT"
docker run -d \
  --name $CONTAINER_NAME \
  -p $PORT:80 \
  $IMAGE_NAME

echo "✅ Deployment complete! Access the app at http://localhost:$PORT"
