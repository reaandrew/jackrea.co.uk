package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"log"
	"os"
	"sync"
	"time"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/ssm"

	"github.com/reaandrew/jackrea-blog/lambdas/internal/auth"
	"github.com/reaandrew/jackrea-blog/lambdas/internal/httputil"
	"github.com/reaandrew/jackrea-blog/lambdas/internal/store"
)

var (
	initOnce      sync.Once
	jwtSecret     string
	adminPassword string
	tokens        *store.TokenStore
	initErr       error
)

func initialize(ctx context.Context) {
	initOnce.Do(func() {
		cfg, err := config.LoadDefaultConfig(ctx)
		if err != nil {
			initErr = err
			return
		}
		ssmc := ssm.NewFromConfig(cfg)
		jwtParam, err := ssmc.GetParameter(ctx, &ssm.GetParameterInput{
			Name:           aws.String(os.Getenv("JWT_SECRET_PARAM")),
			WithDecryption: aws.Bool(true),
		})
		if err != nil {
			initErr = err
			return
		}
		jwtSecret = aws.ToString(jwtParam.Parameter.Value)

		pwParam, err := ssmc.GetParameter(ctx, &ssm.GetParameterInput{
			Name:           aws.String(os.Getenv("ADMIN_PASSWORD_PARAM")),
			WithDecryption: aws.Bool(true),
		})
		if err != nil {
			initErr = err
			return
		}
		adminPassword = aws.ToString(pwParam.Parameter.Value)

		tokens = &store.TokenStore{
			Dynamo: dynamodb.NewFromConfig(cfg),
			Table:  os.Getenv("TOKENS_TABLE"),
		}
	})
}

type loginReq struct {
	Password string `json:"password"`
}

type loginResp struct {
	Token   string `json:"token"`
	Expires int64  `json:"expires_at"`
}

func handler(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	initialize(ctx)
	if initErr != nil {
		log.Printf("init error: %v", initErr)
		return httputil.Error(500, "server not initialised"), nil
	}

	if req.RequestContext.HTTP.Method == "OPTIONS" {
		return httputil.NoContent(), nil
	}

	var lr loginReq
	if err := json.Unmarshal([]byte(req.Body), &lr); err != nil {
		return httputil.Error(400, "invalid json"), nil
	}
	if lr.Password == "" {
		return httputil.Error(400, "password required"), nil
	}

	if subtle.ConstantTimeCompare([]byte(lr.Password), []byte(adminPassword)) != 1 {
		return httputil.Error(401, "invalid credentials"), nil
	}

	token, expiry, err := auth.Issue(jwtSecret, "admin", 24*time.Hour)
	if err != nil {
		log.Printf("issue token: %v", err)
		return httputil.Error(500, "token issue failed"), nil
	}
	if err := tokens.Save(ctx, token, expiry); err != nil {
		log.Printf("save token: %v", err)
		return httputil.Error(500, "token save failed"), nil
	}
	return httputil.JSON(200, loginResp{Token: token, Expires: expiry.Unix()}), nil
}

func main() {
	lambda.Start(handler)
}
