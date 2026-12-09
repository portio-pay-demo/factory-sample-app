# Definition only: this file is not applied by CI or by this change.
# Jira CLOUD-101 - private, encrypted S3 bucket for dev application logs.

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = "us-east-1"
}

locals {
  bucket_name = "app-logs-dev"

  tags = {
    owner = "factoryenablementsession7"
    env   = "dev"
  }
}

resource "aws_s3_bucket" "app_logs_dev" {
  bucket = local.bucket_name
  tags   = local.tags
}

resource "aws_s3_bucket_ownership_controls" "app_logs_dev" {
  bucket = aws_s3_bucket.app_logs_dev.id

  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

resource "aws_s3_bucket_public_access_block" "app_logs_dev" {
  bucket = aws_s3_bucket.app_logs_dev.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "app_logs_dev" {
  bucket = aws_s3_bucket.app_logs_dev.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_versioning" "app_logs_dev" {
  bucket = aws_s3_bucket.app_logs_dev.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "app_logs_dev" {
  bucket = aws_s3_bucket.app_logs_dev.id

  # Versioning must exist before the lifecycle rules that reference versions.
  depends_on = [aws_s3_bucket_versioning.app_logs_dev]

  rule {
    id     = "expire-after-30-days"
    status = "Enabled"

    filter {}

    expiration {
      days = 30
    }

    noncurrent_version_expiration {
      noncurrent_days = 30
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }
}

data "aws_iam_policy_document" "tls_only" {
  statement {
    sid     = "DenyInsecureTransport"
    effect  = "Deny"
    actions = ["s3:*"]

    resources = [
      aws_s3_bucket.app_logs_dev.arn,
      "${aws_s3_bucket.app_logs_dev.arn}/*",
    ]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "tls_only" {
  bucket = aws_s3_bucket.app_logs_dev.id
  policy = data.aws_iam_policy_document.tls_only.json

  # The public access block must be in place before a policy is attached.
  depends_on = [aws_s3_bucket_public_access_block.app_logs_dev]
}
