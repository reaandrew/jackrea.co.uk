package main

import (
	"context"
	"encoding/json"
	"log"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/google/uuid"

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

type seasonInput struct {
	Number      *int                  `json:"number"`
	Title       string                `json:"title"`
	Slug        string                `json:"slug"`
	Status      string                `json:"status"`
	Description string                `json:"description"`
	HeroImage   string                `json:"hero_image"`
	HeadingFont string                `json:"heading_font"`
	BodyFont    string                `json:"body_font"`
	ScriptFont  string                `json:"script_font"`
	BrandColors *store.BrandColors    `json:"brand_colors"`
	Decks       []store.DeckCategory  `json:"decks"`
	LaunchDate  string                `json:"launch_date"`
	Prompt      string                `json:"prompt"`
	PromptNotes string                `json:"prompt_notes"`
}

func handler(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	initialize(ctx)
	if initErr != nil {
		log.Printf("init: %v", initErr)
		return httputil.Error(500, "init failed"), nil
	}

	method := req.RequestContext.HTTP.Method
	id := req.PathParameters["id"]

	switch {
	case method == "OPTIONS":
		return httputil.NoContent(), nil
	case method == "GET" && id == "":
		return list(ctx)
	case method == "GET":
		return getOne(ctx, id)
	case method == "POST":
		return create(ctx, req.Body)
	case method == "PUT":
		return update(ctx, id, req.Body)
	case method == "DELETE":
		return del(ctx, id)
	}
	return httputil.Error(405, "method not allowed"), nil
}

func list(ctx context.Context) (events.APIGatewayV2HTTPResponse, error) {
	all, err := seasons.List(ctx)
	if err != nil {
		log.Printf("list: %v", err)
		return httputil.Error(500, "list failed"), nil
	}
	return httputil.JSON(200, map[string]interface{}{"seasons": all}), nil
}

func getOne(ctx context.Context, id string) (events.APIGatewayV2HTTPResponse, error) {
	sn, err := seasons.Get(ctx, id)
	if err != nil {
		return httputil.Error(500, "get failed"), nil
	}
	if sn == nil {
		return httputil.Error(404, "not found"), nil
	}
	return httputil.JSON(200, sn), nil
}

func create(ctx context.Context, body string) (events.APIGatewayV2HTTPResponse, error) {
	var in seasonInput
	if err := json.Unmarshal([]byte(body), &in); err != nil {
		return httputil.Error(400, "invalid json"), nil
	}
	if in.Title == "" {
		return httputil.Error(400, "title required"), nil
	}

	now := time.Now().UTC()
	sn := &store.Season{
		ID:          uuid.New().String(),
		Title:       in.Title,
		Slug:        firstNonEmpty(in.Slug, slugify(in.Title)),
		Status:      firstNonEmpty(in.Status, store.SeasonStatusUpcoming),
		Description: in.Description,
		HeroImage:   in.HeroImage,
		HeadingFont: in.HeadingFont,
		BodyFont:    in.BodyFont,
		ScriptFont:  in.ScriptFont,
		Decks:       in.Decks,
		LaunchDate:  in.LaunchDate,
		Prompt:      in.Prompt,
		PromptNotes: in.PromptNotes,
		Created:     now,
		Updated:     now,
	}
	if in.Number != nil {
		sn.Number = *in.Number
	}
	if in.BrandColors != nil {
		sn.BrandColors = *in.BrandColors
	}
	if in.Prompt != "" {
		sn.PromptHistory = []store.PromptVersion{
			{Saved: now, Prompt: in.Prompt, Notes: in.PromptNotes},
		}
	}

	if sn.Status == store.SeasonStatusActive {
		if err := seasons.ClearActive(ctx, sn.ID); err != nil {
			log.Printf("clear active: %v", err)
		}
	}

	if err := seasons.Put(ctx, sn); err != nil {
		log.Printf("put: %v", err)
		return httputil.Error(500, "save failed"), nil
	}
	return httputil.JSON(201, sn), nil
}

func update(ctx context.Context, id, body string) (events.APIGatewayV2HTTPResponse, error) {
	if id == "" {
		return httputil.Error(400, "id required"), nil
	}
	existing, err := seasons.Get(ctx, id)
	if err != nil {
		return httputil.Error(500, "lookup failed"), nil
	}
	if existing == nil {
		return httputil.Error(404, "not found"), nil
	}

	var in seasonInput
	if err := json.Unmarshal([]byte(body), &in); err != nil {
		return httputil.Error(400, "invalid json"), nil
	}

	now := time.Now().UTC()
	promptChanged := in.Prompt != "" && in.Prompt != existing.Prompt
	if in.Number != nil {
		existing.Number = *in.Number
	}
	if in.Title != "" {
		existing.Title = in.Title
	}
	if in.Slug != "" {
		existing.Slug = in.Slug
	}
	if in.Status != "" {
		existing.Status = in.Status
	}
	if in.Description != "" {
		existing.Description = in.Description
	}
	existing.HeroImage = in.HeroImage
	if in.HeadingFont != "" {
		existing.HeadingFont = in.HeadingFont
	}
	if in.BodyFont != "" {
		existing.BodyFont = in.BodyFont
	}
	if in.ScriptFont != "" {
		existing.ScriptFont = in.ScriptFont
	}
	if in.BrandColors != nil {
		existing.BrandColors = *in.BrandColors
	}
	if in.Decks != nil {
		existing.Decks = in.Decks
	}
	if in.LaunchDate != "" {
		existing.LaunchDate = in.LaunchDate
	}
	if in.Prompt != "" {
		existing.Prompt = in.Prompt
	}
	if in.PromptNotes != existing.PromptNotes {
		existing.PromptNotes = in.PromptNotes
	}
	if promptChanged {
		existing.PromptHistory = append(existing.PromptHistory, store.PromptVersion{
			Saved: now, Prompt: in.Prompt, Notes: in.PromptNotes,
		})
	}
	existing.Updated = now

	if existing.Status == store.SeasonStatusActive {
		if err := seasons.ClearActive(ctx, existing.ID); err != nil {
			log.Printf("clear active: %v", err)
		}
	}

	if err := seasons.Put(ctx, existing); err != nil {
		return httputil.Error(500, "save failed"), nil
	}
	return httputil.JSON(200, existing), nil
}

func del(ctx context.Context, id string) (events.APIGatewayV2HTTPResponse, error) {
	if id == "" {
		return httputil.Error(400, "id required"), nil
	}
	if err := seasons.Delete(ctx, id); err != nil {
		return httputil.Error(500, "delete failed"), nil
	}
	return httputil.NoContent(), nil
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}

var slugRe = regexp.MustCompile(`[^a-z0-9-]+`)

func slugify(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	s = strings.ReplaceAll(s, " ", "-")
	s = slugRe.ReplaceAllString(s, "")
	s = strings.Trim(s, "-")
	if len(s) > 80 {
		s = s[:80]
	}
	return s
}

func main() {
	lambda.Start(handler)
}
