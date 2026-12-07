#!/bin/bash
# S3 CORS Configuration Script
# Usage:
#   ./tools/s3-cors.sh get                         - View development CORS config
#   ENV_FILE=env/staging.env ./tools/s3-cors.sh get - View staging CORS config
#   ENV_FILE=env/staging.env ./tools/s3-cors.sh set - Apply staging CORS config
#   ENV_FILE=env/staging.env ./tools/s3-cors.sh healthcheck - Verify S3 object permissions

ENV_FILE="${ENV_FILE:-}"

read_env_value() {
    local key="$1"

    sed -n "s/^${key}=//p" "$ENV_FILE" | head -n 1 | tr -d '\r'
}

if [ -n "$ENV_FILE" ]; then
    if [ ! -f "$ENV_FILE" ]; then
        echo "Error: environment file $ENV_FILE not found"
        exit 1
    fi

    # Load only AWS settings; do not source arbitrary environment-file contents.
    for key in AWS_BUCKET AWS_REGION AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN S3_PUBLIC_URL; do
        value="$(read_env_value "$key")"
        if [ -n "$value" ]; then
            export "$key=$value"
        fi
    done
fi

BUCKET="${AWS_BUCKET:-joegreen-dev}"
REGION="${AWS_REGION:-ap-southeast-3}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CORS_FILE="$SCRIPT_DIR/cors/s3-cors.json"
HEALTHCHECK_PREFIX="_healthcheck"
HEALTHCHECK_KEY="$HEALTHCHECK_PREFIX/probe.txt"
HEALTHCHECK_COPY_KEY="$HEALTHCHECK_PREFIX/probe-copy.txt"
S3_PUBLIC_URL="${S3_PUBLIC_URL:-https://$BUCKET.s3.$REGION.amazonaws.com}"
S3_PUBLIC_URL="${S3_PUBLIC_URL%/}"
HEALTHCHECK_REVIEW_TIMEOUT_SECONDS=300
HEALTHCHECK_CREATED_KEYS=()
HEALTHCHECK_FILE=""
HEALTHCHECK_DOWNLOAD_FILE=""

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    echo "Error: aws CLI is not installed. Please install AWS CLI."
    exit 1
fi

check_aws_identity() {
    local total_steps="$1"

    echo "[1/$total_steps] Checking AWS credential identity..."

    if ! AWS_CALLER_ARN="$(aws sts get-caller-identity --query 'Arn' --output text)"; then
        echo "ERROR: AWS credential validation failed. Check the credential and network connection."
        exit 1
    fi

    echo "      AWS caller: $AWS_CALLER_ARN"
    echo "      Target    : s3://$BUCKET ($REGION)"
}

check_bucket_access() {
    local total_steps="$1"
    local aws_error

    echo "[2/$total_steps] Checking bucket access for s3://$BUCKET..."

    if aws_error="$(aws s3api list-objects-v2 --bucket "$BUCKET" --region "$REGION" --max-keys 1 --output text 2>&1)"; then
        echo "      Bucket access verified (s3:ListBucket)."
        return
    fi

    if [[ "$aws_error" == *"NoSuchBucket"* ]]; then
        echo "$aws_error" >&2
        echo "ERROR: S3 bucket does not exist or the bucket name is incorrect."
        exit 1
    fi

    if [[ "$aws_error" == *"AccessDenied"* ]]; then
        echo "      WARNING: s3:ListBucket is not granted; continuing with the CORS check."
        return
    fi

    echo "$aws_error" >&2
    echo "ERROR: Unable to verify bucket access."
    exit 1
}

read_cors_or_exit() {
    local output_mode="$1"

    if [[ "$output_mode" == "show" ]]; then
        if ! aws s3api get-bucket-cors --bucket "$BUCKET" --region "$REGION"; then
            echo "ERROR: Unable to read S3 CORS configuration. Check the bucket name and s3:GetBucketCORS permission."
            exit 1
        fi
    elif ! aws s3api get-bucket-cors --bucket "$BUCKET" --region "$REGION" >/dev/null; then
        echo "ERROR: Unable to read S3 CORS configuration. Check the bucket name and s3:GetBucketCORS permission."
        exit 1
    fi
}

cleanup_healthcheck() {
    local failed_keys=()
    local key

    if [[ -n "$HEALTHCHECK_FILE" ]]; then
        rm -f "$HEALTHCHECK_FILE"
        HEALTHCHECK_FILE=""
    fi

    if [[ -n "$HEALTHCHECK_DOWNLOAD_FILE" ]]; then
        rm -f "$HEALTHCHECK_DOWNLOAD_FILE"
        HEALTHCHECK_DOWNLOAD_FILE=""
    fi

    for key in "${HEALTHCHECK_CREATED_KEYS[@]}"; do
        if aws s3api delete-object --bucket "$BUCKET" --region "$REGION" --key "$key" >/dev/null; then
            echo "[cleanup] Deleted s3://$BUCKET/$key"
        else
            echo "[cleanup] WARNING: Could not delete s3://$BUCKET/$key" >&2
            failed_keys+=("$key")
        fi
    done

    HEALTHCHECK_CREATED_KEYS=("${failed_keys[@]}")
}

handle_healthcheck_interrupt() {
    echo
    echo "Healthcheck interrupted. Cleaning up reserved healthcheck objects..."
    exit 130
}

run_healthcheck() {
    local confirmation
    local cleanup_confirmation
    local public_url

    check_aws_identity 9
    check_bucket_access 9

    echo
    echo "=== S3 Write Healthcheck ==="
    echo "This will create and delete only these reserved healthcheck objects:"
    echo "  - s3://$BUCKET/$HEALTHCHECK_KEY"
    echo "  - s3://$BUCKET/$HEALTHCHECK_COPY_KEY"
    echo "A previous incomplete healthcheck may leave these same objects; they are deleted first."
    echo "No business objects will be listed, modified, or deleted."
    echo "Type exactly 'healthcheck $BUCKET' to continue:"
    read -r confirmation

    if [[ "$confirmation" != "healthcheck $BUCKET" ]]; then
        echo "Healthcheck cancelled."
        return
    fi

    HEALTHCHECK_CREATED_KEYS=("$HEALTHCHECK_KEY" "$HEALTHCHECK_COPY_KEY")
    trap cleanup_healthcheck EXIT
    trap handle_healthcheck_interrupt INT TERM HUP

    echo "[3/9] Removing any stale healthcheck objects..."
    cleanup_healthcheck
    if (( ${#HEALTHCHECK_CREATED_KEYS[@]} > 0 )); then
        echo "ERROR: Stale healthcheck cleanup was incomplete. Resolve the remaining key(s) before retrying." >&2
        exit 1
    fi

    # Register both keys before writing so interruption cleanup covers in-flight AWS requests.
    HEALTHCHECK_CREATED_KEYS=("$HEALTHCHECK_KEY" "$HEALTHCHECK_COPY_KEY")
    HEALTHCHECK_FILE="$(mktemp)"
    HEALTHCHECK_DOWNLOAD_FILE="$(mktemp)"
    printf 'JoeGreen S3 healthcheck\n' > "$HEALTHCHECK_FILE"

    echo "[4/9] Uploading temporary healthcheck object..."
    if ! aws s3api put-object --bucket "$BUCKET" --region "$REGION" --key "$HEALTHCHECK_KEY" --body "$HEALTHCHECK_FILE" >/dev/null; then
        echo "ERROR: Upload check failed. Missing s3:PutObject permission or bucket write access."
        exit 1
    fi

    echo "[5/9] Checking uploaded object metadata..."
    if ! aws s3api head-object --bucket "$BUCKET" --region "$REGION" --key "$HEALTHCHECK_KEY" >/dev/null; then
        echo "ERROR: Metadata check failed. Missing s3:GetObject permission."
        exit 1
    fi

    echo "[6/9] Reading uploaded object..."
    if ! aws s3api get-object --bucket "$BUCKET" --region "$REGION" --key "$HEALTHCHECK_KEY" "$HEALTHCHECK_DOWNLOAD_FILE" >/dev/null; then
        echo "ERROR: Read check failed. Missing s3:GetObject permission."
        exit 1
    fi

    echo "[7/9] Copying temporary healthcheck object..."
    if ! aws s3api copy-object --bucket "$BUCKET" --region "$REGION" --copy-source "$BUCKET/$HEALTHCHECK_KEY" --key "$HEALTHCHECK_COPY_KEY" >/dev/null; then
        echo "ERROR: Copy check failed. Missing s3:GetObject or s3:PutObject permission."
        exit 1
    fi

    echo "[8/9] Checking public object ACL..."
    if ! aws s3api put-object-acl --bucket "$BUCKET" --region "$REGION" --key "$HEALTHCHECK_KEY" --acl public-read >/dev/null; then
        echo "ERROR: Public ACL check failed. Missing s3:PutObjectAcl permission or public ACL is blocked."
        exit 1
    fi

    public_url="$S3_PUBLIC_URL/$HEALTHCHECK_KEY"
    echo "[9/9] Open this temporary public URL in your browser:"
    echo "      $public_url"
    echo "Type exactly 'cleanup $BUCKET' when finished."
    echo "The healthcheck will automatically clean up after $HEALTHCHECK_REVIEW_TIMEOUT_SECONDS seconds."

    if ! read -r -t "$HEALTHCHECK_REVIEW_TIMEOUT_SECONDS" cleanup_confirmation; then
        echo "Review timeout reached. Cleaning up temporary objects..."
    elif [[ "$cleanup_confirmation" != "cleanup $BUCKET" ]]; then
        echo "Unexpected confirmation. Cleaning up temporary objects..."
    else
        echo "Cleanup confirmed. Removing temporary objects..."
    fi

    cleanup_healthcheck

    if (( ${#HEALTHCHECK_CREATED_KEYS[@]} > 0 )); then
        echo "ERROR: Cleanup was incomplete. The remaining object keys are listed above." >&2
        exit 1
    fi

    trap - EXIT INT TERM HUP
    echo "Success: core S3 object permissions are valid and all temporary objects were deleted."
}

case "$1" in
    get)
        check_aws_identity 3
        check_bucket_access 3
        echo "[3/3] Reading CORS config for s3://$BUCKET..."
        read_cors_or_exit show
        echo "Success: AWS connection, credential, bucket, and CORS access are valid."
        ;;
    healthcheck)
        run_healthcheck
        ;;
    set)
        if [ ! -f "$CORS_FILE" ]; then
            echo "Error: $CORS_FILE not found"
            exit 1
        fi
        check_aws_identity 5
        check_bucket_access 5
        echo "[3/5] Verifying current CORS access for s3://$BUCKET..."
        read_cors_or_exit hide
        echo "[4/5] Setting CORS config from $CORS_FILE..."
        if ! aws s3api put-bucket-cors --bucket "$BUCKET" --region "$REGION" --cors-configuration "file://$CORS_FILE"; then
            echo "ERROR: Unable to update S3 CORS configuration. Check s3:PutBucketCORS permission."
            exit 1
        fi
        echo "[5/5] Verifying applied CORS config..."
        read_cors_or_exit show
        echo "Success: AWS connection, credential, bucket, and CORS configuration are valid."
        ;;
    *)
        echo "S3 CORS Configuration Script"
        echo ""
        echo "Usage:"
        echo "  $0 get   - View current CORS config"
        echo "  $0 set   - Apply CORS config from s3-cors.json"
        echo "  $0 healthcheck - Verify core S3 object permissions with temporary objects"
        echo ""
        echo "Current bucket: s3://$BUCKET"
        exit 1
        ;;
esac
