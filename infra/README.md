# infra

Terraform definitions for cloud resources.

## s3-app-logs-dev.tf

Private, encrypted S3 bucket `app-logs-dev` (us-east-1, env `dev`) for application logs, requested in Jira CLOUD-101.

- Block Public Access fully on, bucket-owner-enforced ownership, TLS-only bucket policy
- Default encryption SSE-S3 (AES256), versioning enabled
- Lifecycle: current objects and noncurrent versions expire after 30 days, incomplete multipart uploads abort after 7 days
- Tags: `owner=factoryenablementsession7`, `env=dev`

**Definition only: this is not applied and no cloud resource is created.** Check it with:

```bash
cd infra
terraform fmt -check
terraform init -backend=false
terraform validate
```
