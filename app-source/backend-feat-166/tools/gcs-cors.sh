#!/bin/bash
# GCS CORS Configuration Script
# Usage:
#   ./tools/gcs-cors.sh get   - View current CORS config
#   ./tools/gcs-cors.sh set   - Apply CORS config from tools/cors/cors.json

BUCKET="joe-green"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CORS_FILE="$SCRIPT_DIR/cors/cors.json"

# Check if gsutil is installed
if ! command -v gsutil &> /dev/null; then
    echo "Error: gsutil is not installed. Please install Google Cloud SDK."
    exit 1
fi

case "$1" in
    get)
        echo "Getting CORS config for gs://$BUCKET..."
        gsutil cors get gs://$BUCKET
        ;;
    set)
        if [ ! -f "$CORS_FILE" ]; then
            echo "Error: $CORS_FILE not found"
            exit 1
        fi
        echo "Setting CORS config for gs://$BUCKET from $CORS_FILE..."
        gsutil cors set "$CORS_FILE" gs://$BUCKET
        echo "Done! Verifying..."
        gsutil cors get gs://$BUCKET
        ;;
    *)
        echo "GCS CORS Configuration Script"
        echo ""
        echo "Usage:"
        echo "  $0 get   - View current CORS config"
        echo "  $0 set   - Apply CORS config from cors.json"
        echo ""
        echo "Current bucket: gs://$BUCKET"
        exit 1
        ;;
esac
