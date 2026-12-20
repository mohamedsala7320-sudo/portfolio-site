import json
import os
import time

import boto3

table = boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])

# الأزرار المسموحة بس، أي اسم تاني بيترفض
ALLOWED = {
    "visit", "whatsapp", "x", "github", "linkedin", "cv", "email",
    "project-cloud-devops", "project-docker", "project-devops-labs",
}


def response(code, body):
    return {
        "statusCode": code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }


def handler(event, context):
    try:
        button = json.loads(event.get("body") or "{}").get("button")
    except ValueError:
        return response(400, {"error": "bad json"})

    if button not in ALLOWED:
        return response(400, {"error": "unknown button"})

    result = table.update_item(
        Key={"button": button},
        UpdateExpression="ADD #c :one",
        ExpressionAttributeNames={"#c": "count"},
        ExpressionAttributeValues={":one": 1},
        ReturnValues="UPDATED_NEW",
    )

    # CloudWatch Embedded Metric Format: السطر ده بيتحول لمقياس تلقائي
    print(json.dumps({
        "_aws": {
            "Timestamp": int(time.time() * 1000),
            "CloudWatchMetrics": [{
                "Namespace": "Portfolio",
                "Dimensions": [["Button"]],
                "Metrics": [{"Name": "Clicks", "Unit": "Count"}],
            }],
        },
        "Button": button,
        "Clicks": 1,
    }))

    return response(200, {"button": button, "count": int(result["Attributes"]["count"])})
