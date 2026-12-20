data "archive_file" "tracker" {
  type        = "zip"
  source_file = "${path.module}/../lambda/tracker.py"
  output_path = "${path.module}/tracker.zip"
}

resource "aws_dynamodb_table" "clicks" {
  name         = "portfolio-clicks"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "button"

  attribute {
    name = "button"
    type = "S"
  }
}

resource "aws_cloudwatch_log_group" "tracker" {
  name              = "/aws/lambda/portfolio-tracker"
  retention_in_days = 14
}

resource "aws_iam_role" "tracker" {
  name = "portfolio-tracker-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "tracker" {
  name = "portfolio-tracker-policy"
  role = aws_iam_role.tracker.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["dynamodb:UpdateItem"]
        Resource = aws_dynamodb_table.clicks.arn
      },
      {
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.tracker.arn}:*"
      }
    ]
  })
}

resource "aws_lambda_function" "tracker" {
  function_name    = "portfolio-tracker"
  role             = aws_iam_role.tracker.arn
  handler          = "tracker.handler"
  runtime          = "python3.12"
  filename         = data.archive_file.tracker.output_path
  source_code_hash = data.archive_file.tracker.output_base64sha256
  timeout          = 5
  memory_size      = 128

  environment {
    variables = {
      TABLE_NAME = aws_dynamodb_table.clicks.name
    }
  }

  depends_on = [aws_cloudwatch_log_group.tracker]
}

resource "aws_apigatewayv2_api" "tracker" {
  name          = "portfolio-tracker-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = ["*"]
    allow_methods = ["POST", "OPTIONS"]
    allow_headers = ["content-type"]
  }
}

resource "aws_apigatewayv2_integration" "tracker" {
  api_id                 = aws_apigatewayv2_api.tracker.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.tracker.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "click" {
  api_id    = aws_apigatewayv2_api.tracker.id
  route_key = "POST /click"
  target    = "integrations/${aws_apigatewayv2_integration.tracker.id}"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.tracker.id
  name        = "$default"
  auto_deploy = true

  # حماية من الكليكات الوهمية
  default_route_settings {
    throttling_burst_limit = 10
    throttling_rate_limit  = 5
  }
}

resource "aws_lambda_permission" "apigw" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.tracker.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.tracker.execution_arn}/*/*"
}

output "tracker_api_url" {
  value = aws_apigatewayv2_api.tracker.api_endpoint
}
