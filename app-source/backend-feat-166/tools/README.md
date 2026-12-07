# Backend Operations Tools

Run all commands from the backend root using Git Bash.

```bash
cd /d/Work/Nusantech/JoeGreen/QR/backend-166-crt-integration-mapping
```

## Production Database Bootstrap

For the one-time production database initialization and internal RBAC/account
copy procedure, see:

- [`tools/production-bootstrap/README.md`](production-bootstrap/README.md)

This procedure does not reset S3 and does not import product data.

## S3 Tools

## View CORS

```bash
ENV_FILE=env/staging.env ./tools/s3-cors.sh get
```

Checks AWS identity, bucket access, and the current CORS configuration.

## Apply CORS

Update `tools/cors/s3-cors.json`, then run:

```bash
ENV_FILE=env/staging.env ./tools/s3-cors.sh set
```

This replaces the bucket CORS configuration with the JSON file and verifies it afterward.

## S3 Healthcheck

```bash
ENV_FILE=env/staging.env ./tools/s3-cors.sh healthcheck
```

The healthcheck tests upload, read, copy, public ACL, and delete permissions using only:

```text
_healthcheck/probe.txt
_healthcheck/probe-copy.txt
```

After the public URL is shown, open it in a browser. Type the requested cleanup confirmation when finished. The script automatically cleans up after five minutes and also attempts cleanup on Ctrl+C.

## Environment Files

| Target | Command environment file |
| --- | --- |
| MYSG staging | `env/staging.env` |
| MY staging | `env/staging-my.env` |
| ID staging | `env/staging-id.env` |

## Required Permissions

Application runtime uses `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`, `s3:PutObjectAcl`, `s3:AbortMultipartUpload`, and `s3:ListMultipartUploadParts` on `arn:aws:s3:::<bucket>/*`.

The S3 tools additionally use `s3:ListBucket`, `s3:GetBucketCORS`, and `s3:PutBucketCORS` on `arn:aws:s3:::<bucket>`.

`s3:PutObjectAcl` also requires the bucket not to block public ACLs. Do not put credentials in this README or commands.
