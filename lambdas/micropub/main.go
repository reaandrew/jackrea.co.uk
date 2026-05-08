package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"log"
	"net/url"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/google/uuid"

	"github.com/reaandrew/jackrea-blog/lambdas/internal/httputil"
	"github.com/reaandrew/jackrea-blog/lambdas/internal/store"
)

var (
	initOnce sync.Once
	posts    *store.Store
	siteURL  string
	mediaURL string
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
		siteURL = strings.TrimRight(os.Getenv("SITE_URL"), "/")
		mediaURL = strings.TrimRight(os.Getenv("MEDIA_ENDPOINT"), "/")
	})
}

// Micropub h-entry payload (JSON-encoded form)
type mpEntry struct {
	Type       []string               `json:"type"`
	Properties map[string]interface{} `json:"properties"`
}

type mpAction struct {
	Action  string                 `json:"action"`
	URL     string                 `json:"url"`
	Replace map[string]interface{} `json:"replace,omitempty"`
	Add     map[string]interface{} `json:"add,omitempty"`
	Delete  interface{}            `json:"delete,omitempty"`
}

func handler(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	initialize(ctx)
	if initErr != nil {
		log.Printf("init: %v", initErr)
		return httputil.Error(500, "server not initialised"), nil
	}

	method := req.RequestContext.HTTP.Method
	switch method {
	case "OPTIONS":
		return httputil.NoContent(), nil
	case "GET":
		return handleGet(ctx, req)
	case "POST":
		return handlePost(ctx, req)
	default:
		return httputil.Error(405, "method not allowed"), nil
	}
}

func handleGet(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	q := req.QueryStringParameters["q"]
	switch q {
	case "config":
		return httputil.JSON(200, map[string]interface{}{
			"media-endpoint": mediaURL,
			"syndicate-to":   []string{},
			"post-types": []map[string]string{
				{"type": "note", "name": "Note"},
				{"type": "article", "name": "Article"},
			},
		}), nil
	case "source":
		u := req.QueryStringParameters["url"]
		if u == "" {
			return httputil.Error(400, "url required"), nil
		}
		id := idFromURL(u)
		p, err := posts.Get(ctx, id, true)
		if err != nil {
			log.Printf("get: %v", err)
			return httputil.Error(500, "fetch failed"), nil
		}
		if p == nil {
			return httputil.Error(404, "not found"), nil
		}
		return httputil.JSON(200, postToMicropub(p)), nil
	case "syndicate-to":
		return httputil.JSON(200, map[string]interface{}{"syndicate-to": []string{}}), nil
	}

	all, err := posts.ListAll(ctx, 100)
	if err != nil {
		return httputil.Error(500, "list failed"), nil
	}
	out := make([]map[string]interface{}, 0, len(all))
	for _, p := range all {
		out = append(out, map[string]interface{}{
			"id":        p.ID,
			"slug":      p.Slug,
			"title":     p.Title,
			"status":    p.Status,
			"updated":   p.Updated.Format(time.RFC3339),
			"season_id": p.SeasonID,
			"deck":      p.Deck,
			"url":       fmt.Sprintf("%s/posts/%s", siteURL, p.ID),
		})
	}
	return httputil.JSON(200, map[string]interface{}{"items": out}), nil
}

func handlePost(ctx context.Context, req events.APIGatewayV2HTTPRequest) (events.APIGatewayV2HTTPResponse, error) {
	body := req.Body
	if req.IsBase64Encoded {
		dec, err := base64.StdEncoding.DecodeString(body)
		if err != nil {
			return httputil.Error(400, "invalid base64 body"), nil
		}
		body = string(dec)
	}

	ct := contentType(req.Headers)

	// Action requests (update/delete) come as form or JSON with "action" field
	if strings.HasPrefix(ct, "application/json") {
		// Try to parse as action first
		var a mpAction
		if err := json.Unmarshal([]byte(body), &a); err == nil && a.Action != "" {
			return handleAction(ctx, &a)
		}
		var entry mpEntry
		if err := json.Unmarshal([]byte(body), &entry); err != nil {
			return httputil.Error(400, "invalid json"), nil
		}
		return create(ctx, entry.Properties, propType(entry.Type))
	}

	// form-encoded
	form, err := url.ParseQuery(body)
	if err != nil {
		return httputil.Error(400, "invalid form body"), nil
	}
	if form.Get("action") != "" {
		a := &mpAction{
			Action: form.Get("action"),
			URL:    form.Get("url"),
		}
		return handleAction(ctx, a)
	}
	props := map[string]interface{}{}
	for k, vs := range form {
		if k == "h" || k == "access_token" {
			continue
		}
		// Micropub form: brackets denote multi-value
		key := strings.TrimSuffix(k, "[]")
		ifs := make([]interface{}, len(vs))
		for i, v := range vs {
			ifs[i] = v
		}
		props[key] = ifs
	}
	return create(ctx, props, form.Get("h"))
}

func handleAction(ctx context.Context, a *mpAction) (events.APIGatewayV2HTTPResponse, error) {
	if a.URL == "" {
		return httputil.Error(400, "url required"), nil
	}
	id := idFromURL(a.URL)
	p, err := posts.Get(ctx, id, true)
	if err != nil {
		return httputil.Error(500, "fetch failed"), nil
	}
	if p == nil {
		return httputil.Error(404, "not found"), nil
	}

	switch a.Action {
	case "delete":
		if err := posts.Delete(ctx, id); err != nil {
			return httputil.Error(500, "delete failed"), nil
		}
		return httputil.NoContent(), nil
	case "update":
		applyUpdate(p, a)
		p.Updated = time.Now().UTC()
		if err := posts.Put(ctx, p); err != nil {
			log.Printf("save: %v", err)
			return httputil.Error(500, "save failed"), nil
		}
		return httputil.NoContent(), nil
	}
	return httputil.Error(400, "unknown action"), nil
}

func applyUpdate(p *store.Post, a *mpAction) {
	for k, v := range a.Replace {
		setProp(p, k, v)
	}
	// add and delete are simplified — full Micropub semantics are complex
	for k, v := range a.Add {
		setProp(p, k, v)
	}
	if del, ok := a.Delete.([]interface{}); ok {
		for _, k := range del {
			if s, ok := k.(string); ok {
				setProp(p, s, []interface{}{""})
			}
		}
	}
}

func setProp(p *store.Post, key string, val interface{}) {
	first := firstString(val)
	switch key {
	case "name":
		p.Title = first
	case "content":
		p.Content = first
	case "summary":
		p.Summary = first
	case "post-status":
		if first == "published" {
			p.Status = store.StatusPublished
		} else {
			p.Status = store.StatusDraft
		}
	case "category":
		p.Categories = toStringSlice(val)
	case "mp-slug":
		p.Slug = slugify(first)
	case "mp-season", "season":
		p.SeasonID = first
	case "mp-deck", "deck":
		p.Deck = first
	case "published":
		if t, err := time.Parse(time.RFC3339, first); err == nil {
			p.Created = t
		}
	case "updated":
		if t, err := time.Parse(time.RFC3339, first); err == nil {
			p.Updated = t
		}
	}
}

func create(ctx context.Context, props map[string]interface{}, _ string) (events.APIGatewayV2HTTPResponse, error) {
	now := time.Now().UTC()
	p := &store.Post{
		ID:      uuid.New().String(),
		Created: now,
		Updated: now,
		Status:  store.StatusPublished,
	}
	for k, v := range props {
		setProp(p, k, v)
	}
	if p.Slug == "" {
		p.Slug = slugify(p.Title)
	}
	if p.Slug == "" {
		p.Slug = p.ID[:8]
	}
	if statusVal, ok := props["post-status"]; ok {
		if firstString(statusVal) == "draft" {
			p.Status = store.StatusDraft
		}
	}
	if err := posts.Put(ctx, p); err != nil {
		log.Printf("save: %v", err)
		return httputil.Error(500, "save failed"), nil
	}
	loc := fmt.Sprintf("%s/posts/%s", siteURL, p.ID)
	return httputil.WithLocation(201, loc), nil
}

func postToMicropub(p *store.Post) map[string]interface{} {
	props := map[string][]interface{}{
		"name":        {p.Title},
		"content":     {p.Content},
		"summary":     {p.Summary},
		"published":   {p.Created.Format(time.RFC3339)},
		"updated":     {p.Updated.Format(time.RFC3339)},
		"post-status": {p.Status},
		"mp-slug":     {p.Slug},
		"category":    toInterfaces(p.Categories),
	}
	if p.SeasonID != "" {
		props["mp-season"] = []interface{}{p.SeasonID}
	}
	if p.Deck != "" {
		props["mp-deck"] = []interface{}{p.Deck}
	}
	return map[string]interface{}{"type": []string{"h-entry"}, "properties": props}
}

func toInterfaces(s []string) []interface{} {
	out := make([]interface{}, len(s))
	for i, v := range s {
		out[i] = v
	}
	return out
}

func toStringSlice(v interface{}) []string {
	switch x := v.(type) {
	case []interface{}:
		out := make([]string, 0, len(x))
		for _, e := range x {
			if s, ok := e.(string); ok && s != "" {
				out = append(out, s)
			}
		}
		return out
	case string:
		if x == "" {
			return nil
		}
		return []string{x}
	}
	return nil
}

func firstString(v interface{}) string {
	switch x := v.(type) {
	case []interface{}:
		if len(x) == 0 {
			return ""
		}
		s, _ := x[0].(string)
		return s
	case string:
		return x
	}
	return ""
}

func contentType(headers map[string]string) string {
	for k, v := range headers {
		if strings.EqualFold(k, "content-type") {
			return strings.ToLower(v)
		}
	}
	return ""
}

func idFromURL(u string) string {
	parts := strings.Split(strings.Trim(u, "/"), "/")
	return parts[len(parts)-1]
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

func propType(types []string) string {
	if len(types) > 0 {
		return strings.TrimPrefix(types[0], "h-")
	}
	return "entry"
}

func main() {
	lambda.Start(handler)
}
