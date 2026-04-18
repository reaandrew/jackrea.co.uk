package main

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"log"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/google/uuid"

	"github.com/reaandrew/jackrea-blog/lambdas/internal/httputil"
)

var (
	initOnce  sync.Once
	s3client  *s3.Client
	mediaBkt  string
	mediaPrefix string
	mediaURL  string
	initErr   error
)

func initialize(ctx context.Context) {
	initOnce.Do(func() {
		cfg, err := config.LoadDefaultConfig(ctx)
		if err != nil {
			initErr = err
			return
		}
		s3client = s3.NewFromConfig(cfg)
		mediaBkt = os.Getenv("MEDIA_BUCKET")
		mediaPrefix = strings.Trim(os.Getenv("MEDIA_PREFIX"), "/")
		if mediaPrefix == "" {
			mediaPrefix = "media"
		}
		mediaURL = strings.TrimRight(os.Getenv("MEDIA_URL_BASE"), "/")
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
	if req.RequestContext.HTTP.Method != "POST" {
		return httputil.Error(405, "method not allowed"), nil
	}

	ct := ""
	for k, v := range req.Headers {
		if strings.EqualFold(k, "content-type") {
			ct = v
			break
		}
	}
	if !strings.HasPrefix(strings.ToLower(ct), "multipart/form-data") {
		return httputil.Error(400, "multipart/form-data required"), nil
	}

	body := req.Body
	if req.IsBase64Encoded {
		dec, err := base64.StdEncoding.DecodeString(body)
		if err != nil {
			return httputil.Error(400, "invalid base64 body"), nil
		}
		body = string(dec)
	}

	_, params, err := mimeParse(ct)
	if err != nil {
		return httputil.Error(400, "bad content-type"), nil
	}
	boundary := params["boundary"]
	if boundary == "" {
		return httputil.Error(400, "missing multipart boundary"), nil
	}

	mr := multipart.NewReader(bytes.NewReader([]byte(body)), boundary)
	for {
		part, err := mr.NextPart()
		if err != nil {
			break
		}
		if part.FormName() != "file" {
			continue
		}
		filename := part.FileName()
		if filename == "" {
			filename = "upload"
		}
		buf := new(bytes.Buffer)
		if _, err := buf.ReadFrom(part); err != nil {
			return httputil.Error(500, "read upload failed"), nil
		}
		ext := strings.ToLower(filepath.Ext(filename))
		key := fmt.Sprintf("%s/%s/%s%s", mediaPrefix, time.Now().Format("2006/01"), uuid.New().String(), ext)
		mtype := http.DetectContentType(buf.Bytes())
		_, err = s3client.PutObject(ctx, &s3.PutObjectInput{
			Bucket:      aws.String(mediaBkt),
			Key:         aws.String(key),
			Body:        bytes.NewReader(buf.Bytes()),
			ContentType: aws.String(mtype),
			CacheControl: aws.String("public, max-age=31536000, immutable"),
		})
		if err != nil {
			log.Printf("upload: %v", err)
			return httputil.Error(500, "upload failed"), nil
		}
		loc := fmt.Sprintf("%s/%s", mediaURL, key)
		return httputil.WithLocation(201, loc), nil
	}
	return httputil.Error(400, "no file part"), nil
}

func mimeParse(s string) (string, map[string]string, error) {
	parts := strings.Split(s, ";")
	mtype := strings.TrimSpace(parts[0])
	params := map[string]string{}
	for _, p := range parts[1:] {
		p = strings.TrimSpace(p)
		eq := strings.IndexByte(p, '=')
		if eq < 0 {
			continue
		}
		k := strings.TrimSpace(p[:eq])
		v := strings.Trim(strings.TrimSpace(p[eq+1:]), `"`)
		params[k] = v
	}
	return mtype, params, nil
}

func main() {
	lambda.Start(handler)
}
