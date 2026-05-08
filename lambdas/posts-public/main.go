package main

import (
	"context"
	"log"
	"os"
	"strings"
	"sync"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/s3"

	"github.com/reaandrew/jackrea-blog/lambdas/internal/httputil"
	"github.com/reaandrew/jackrea-blog/lambdas/internal/store"
)

var (
	initOnce sync.Once
	posts    *store.Store
	initErr  error
)

func initialize(ctx context.Context) {
	initOnce.Do(func() {
		cfg, err := config.LoadDefaultConfig(ctx)
		if err != nil {
			initErr = err
			return
		}
		posts = &store.Store{
			Dynamo:     dynamodb.NewFromConfig(cfg),
			S3:         s3.NewFromConfig(cfg),
			PostsTable: os.Getenv("POSTS_TABLE"),
			ContentBkt: os.Getenv("CONTENT_BUCKET"),
		}
	})
}

func handler(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	initialize(ctx)
	if initErr != nil {
		return httputil.Error(500, "init failed"), nil
	}
	if req.RequestContext.HTTP.Method == "OPTIONS" {
		return httputil.NoContent(), nil
	}

	path := strings.TrimSuffix(req.RawPath, "/")
	parts := strings.Split(path, "/")

	if id, ok := req.PathParameters["id"]; ok && id != "" {
		p, err := posts.Get(ctx, id, true)
		if err != nil {
			log.Printf("get: %v", err)
			return httputil.Error(500, "fetch failed"), nil
		}
		if p == nil || p.Status != store.StatusPublished {
			return httputil.Error(404, "not found"), nil
		}
		return httputil.JSON(200, p), nil
	}

	seasonFilter := req.QueryStringParameters["season"]
	var (
		all []store.Post
		err error
	)
	if seasonFilter != "" {
		all, err = posts.ListPublishedBySeason(ctx, seasonFilter, 100)
	} else {
		all, err = posts.ListPublished(ctx, 100)
	}
	if err != nil {
		log.Printf("list: %v", err)
		return httputil.Error(500, "list failed"), nil
	}
	// Strip content from list view to keep payload small
	for i := range all {
		all[i].Content = ""
	}
	_ = parts
	return httputil.JSON(200, map[string]interface{}{"posts": all}), nil
}

func main() {
	lambda.Start(handler)
}
