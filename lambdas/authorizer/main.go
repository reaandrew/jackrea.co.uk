package main

import (
	"context"
	"log"
	"os"
	"strings"
	"sync"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/ssm"

	"github.com/reaandrew/jackrea-blog/lambdas/internal/auth"
	"github.com/reaandrew/jackrea-blog/lambdas/internal/store"
)

var (
	initOnce  sync.Once
	jwtSecret string
	tokens    *store.TokenStore
	initErr   error
)

func initialize(ctx context.Context) {
	initOnce.Do(func() {
		cfg, err := config.LoadDefaultConfig(ctx)
		if err != nil {
			initErr = err
			return
		}
		ssmc := ssm.NewFromConfig(cfg)
		out, err := ssmc.GetParameter(ctx, &ssm.GetParameterInput{
			Name:           aws.String(os.Getenv("JWT_SECRET_PARAM")),
			WithDecryption: aws.Bool(true),
		})
		if err != nil {
			initErr = err
			return
		}
		jwtSecret = aws.ToString(out.Parameter.Value)
		tokens = &store.TokenStore{
			Dynamo: dynamodb.NewFromConfig(cfg),
			Table:  os.Getenv("TOKENS_TABLE"),
		}
	})
}

func handler(ctx context.Context, req events.APIGatewayV2CustomAuthorizerV2Request) (events.APIGatewayV2CustomAuthorizerSimpleResponse, error) {
	initialize(ctx)
	if initErr != nil {
		log.Printf("init error: %v", initErr)
		return events.APIGatewayV2CustomAuthorizerSimpleResponse{IsAuthorized: false}, nil
	}

	tokenStr := ""
	for k, v := range req.Headers {
		if strings.EqualFold(k, "authorization") {
			tokenStr = strings.TrimSpace(strings.TrimPrefix(v, "Bearer "))
			break
		}
	}
	if tokenStr == "" {
		return events.APIGatewayV2CustomAuthorizerSimpleResponse{IsAuthorized: false}, nil
	}

	claims, err := auth.Parse(jwtSecret, tokenStr)
	if err != nil {
		log.Printf("jwt parse: %v", err)
		return events.APIGatewayV2CustomAuthorizerSimpleResponse{IsAuthorized: false}, nil
	}

	exists, err := tokens.Exists(ctx, tokenStr)
	if err != nil {
		log.Printf("token lookup error: %v", err)
		return events.APIGatewayV2CustomAuthorizerSimpleResponse{IsAuthorized: false}, nil
	}
	if !exists {
		return events.APIGatewayV2CustomAuthorizerSimpleResponse{IsAuthorized: false}, nil
	}

	return events.APIGatewayV2CustomAuthorizerSimpleResponse{
		IsAuthorized: true,
		Context: map[string]interface{}{
			"sub": claims.Sub,
		},
	}, nil
}

func main() {
	lambda.Start(handler)
}
