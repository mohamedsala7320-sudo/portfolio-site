locals {
  tracked_buttons = [
    "visit", "whatsapp", "x", "github", "linkedin", "cv", "email",
    "project-cloud-devops", "project-docker", "project-devops-labs",
  ]

  # غيّر "site" لو اسم الـ distribution عندك مختلف
  cf_id = aws_cloudfront_distribution.site.id
}

resource "aws_cloudwatch_dashboard" "portfolio" {
  dashboard_name = "portfolio-monitoring"

  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric", x = 0, y = 0, width = 24, height = 6
        properties = {
          title  = "Clicks per button"
          view   = "singleValue"
          region = "eu-north-1"
          stat   = "Sum"
          period = 86400
          metrics = [
            for b in local.tracked_buttons :
            ["Portfolio", "Clicks", "Button", b, { label = b }]
          ]
        }
      },
      {
        type = "metric", x = 0, y = 6, width = 12, height = 6
        properties = {
          title  = "CloudFront requests"
          view   = "timeSeries"
          region = "us-east-1"
          stat   = "Sum"
          period = 3600
          metrics = [
            ["AWS/CloudFront", "Requests", "DistributionId", local.cf_id, "Region", "Global"]
          ]
        }
      },
      {
        type = "metric", x = 12, y = 6, width = 12, height = 6
        properties = {
          title  = "Bandwidth (bytes downloaded)"
          view   = "timeSeries"
          region = "us-east-1"
          stat   = "Sum"
          period = 3600
          metrics = [
            ["AWS/CloudFront", "BytesDownloaded", "DistributionId", local.cf_id, "Region", "Global"]
          ]
        }
      },
      {
        type = "metric", x = 0, y = 12, width = 12, height = 6
        properties = {
          title  = "CloudFront error rate (%)"
          view   = "timeSeries"
          region = "us-east-1"
          stat   = "Average"
          period = 3600
          metrics = [
            ["AWS/CloudFront", "4xxErrorRate", "DistributionId", local.cf_id, "Region", "Global"],
            ["AWS/CloudFront", "5xxErrorRate", "DistributionId", local.cf_id, "Region", "Global"]
          ]
        }
      },
      {
        type = "metric", x = 12, y = 12, width = 12, height = 6
        properties = {
          title  = "Tracker Lambda"
          view   = "timeSeries"
          region = "eu-north-1"
          stat   = "Sum"
          period = 3600
          metrics = [
            ["AWS/Lambda", "Invocations", "FunctionName", aws_lambda_function.tracker.function_name],
            ["AWS/Lambda", "Errors", "FunctionName", aws_lambda_function.tracker.function_name]
          ]
        }
      }
    ]
  })
}

output "dashboard_url" {
  value = "https://eu-north-1.console.aws.amazon.com/cloudwatch/home?region=eu-north-1#dashboards:name=${aws_cloudwatch_dashboard.portfolio.dashboard_name}"
}
