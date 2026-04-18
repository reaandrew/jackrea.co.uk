package main

import (
	"context"
	"log"
	"os"
	"sync"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"

	"github.com/reaandrew/jackrea-blog/lambdas/internal/httputil"
	"github.com/reaandrew/jackrea-blog/lambdas/internal/store"
)

var (
	initOnce sync.Once
	seasons  *store.SeasonStore
	initErr  error
)

func initialize(ctx context.Context) {
	initOnce.Do(func() {
		cfg, err := config.LoadDefaultConfig(ctx)
		if err != nil {
			initErr = err
			return
		}
		seasons = &store.SeasonStore{
			Dynamo: dynamodb.NewFromConfig(cfg),
			Table:  os.Getenv("SEASONS_TABLE"),
		}
	})
}

// Strip admin-only fields from the public payload (prompt, notes, history).
type publicSeason struct {
	ID          string                 `json:"id"`
	Number      int                    `json:"number"`
	Title       string                 `json:"title"`
	Slug        string                 `json:"slug"`
	Status      string                 `json:"status"`
	Description string                 `json:"description,omitempty"`
	HeroImage   string                 `json:"hero_image,omitempty"`
	HeadingFont string                 `json:"heading_font,omitempty"`
	BodyFont    string                 `json:"body_font,omitempty"`
	ScriptFont  string                 `json:"script_font,omitempty"`
	BrandColors store.BrandColors      `json:"brand_colors,omitempty"`
	Decks       []store.DeckCategory   `json:"decks,omitempty"`
	LaunchDate  string                 `json:"launch_date,omitempty"`
}

func sanitise(s *store.Season) publicSeason {
	return publicSeason{
		ID: s.ID, Number: s.Number, Title: s.Title, Slug: s.Slug, Status: s.Status,
		Description: s.Description, HeroImage: s.HeroImage,
		HeadingFont: s.HeadingFont, BodyFont: s.BodyFont, ScriptFont: s.ScriptFont,
		BrandColors: s.BrandColors, Decks: s.Decks, LaunchDate: s.LaunchDate,
	}
}

func handler(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	initialize(ctx)
	if initErr != nil {
		return httputil.Error(500, "init failed"), nil
	}
	if req.RequestContext.HTTP.Method == "OPTIONS" {
		return httputil.NoContent(), nil
	}

	id := req.PathParameters["id"]
	scope := req.PathParameters["scope"]

	if scope == "active" {
		sn, err := seasons.Active(ctx)
		if err != nil {
			return httputil.Error(500, "active failed"), nil
		}
		if sn == nil {
			return httputil.Error(404, "no active season"), nil
		}
		return httputil.JSON(200, sanitise(sn)), nil
	}

	if id != "" {
		sn, err := seasons.Get(ctx, id)
		if err != nil {
			return httputil.Error(500, "get failed"), nil
		}
		if sn == nil {
			return httputil.Error(404, "not found"), nil
		}
		return httputil.JSON(200, sanitise(sn)), nil
	}

	all, err := seasons.List(ctx)
	if err != nil {
		log.Printf("list: %v", err)
		return httputil.Error(500, "list failed"), nil
	}
	out := make([]publicSeason, 0, len(all))
	for i := range all {
		out = append(out, sanitise(&all[i]))
	}
	return httputil.JSON(200, map[string]interface{}{"seasons": out}), nil
}

func main() {
	lambda.Start(handler)
}
