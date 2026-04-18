package httputil

import (
	"encoding/json"

	"github.com/aws/aws-lambda-go/events"
)

func cors() map[string]string {
	return map[string]string{
		"Access-Control-Allow-Origin":  "*",
		"Access-Control-Allow-Headers": "Authorization, Content-Type",
		"Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
	}
}

func JSON(status int, v interface{}) events.APIGatewayV2HTTPResponse {
	body, _ := json.Marshal(v)
	h := cors()
	h["Content-Type"] = "application/json"
	return events.APIGatewayV2HTTPResponse{
		StatusCode: status,
		Headers:    h,
		Body:       string(body),
	}
}

func Text(status int, body string) events.APIGatewayV2HTTPResponse {
	h := cors()
	h["Content-Type"] = "text/plain; charset=utf-8"
	return events.APIGatewayV2HTTPResponse{
		StatusCode: status,
		Headers:    h,
		Body:       body,
	}
}

func Error(status int, msg string) events.APIGatewayV2HTTPResponse {
	return JSON(status, map[string]string{"error": msg})
}

func WithLocation(status int, location string) events.APIGatewayV2HTTPResponse {
	h := cors()
	h["Location"] = location
	return events.APIGatewayV2HTTPResponse{
		StatusCode: status,
		Headers:    h,
	}
}

func NoContent() events.APIGatewayV2HTTPResponse {
	return events.APIGatewayV2HTTPResponse{StatusCode: 204, Headers: cors()}
}
