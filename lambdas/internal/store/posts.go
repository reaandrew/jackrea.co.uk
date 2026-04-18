package store

import (
	"bytes"
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

const (
	StatusDraft     = "draft"
	StatusPublished = "published"
)

type Post struct {
	ID            string    `dynamodbav:"post_id" json:"id"`
	Slug          string    `dynamodbav:"slug" json:"slug"`
	Title         string    `dynamodbav:"title" json:"title"`
	Summary       string    `dynamodbav:"summary,omitempty" json:"summary,omitempty"`
	Status        string    `dynamodbav:"status" json:"status"`
	Categories    []string  `dynamodbav:"categories,omitempty" json:"categories,omitempty"`
	SeasonID      string    `dynamodbav:"season_id,omitempty" json:"season_id,omitempty"`
	Deck          string    `dynamodbav:"deck,omitempty" json:"deck,omitempty"`
	Created       time.Time `dynamodbav:"created" json:"published"`
	Updated       time.Time `dynamodbav:"updated" json:"updated"`
	ContentKey    string    `dynamodbav:"content_key" json:"-"`
	ContentS3Ver  string    `dynamodbav:"content_s3_version,omitempty" json:"current_version,omitempty"`
	Content       string    `dynamodbav:"-" json:"content,omitempty"`
}

type Store struct {
	Dynamo       *dynamodb.Client
	S3           *s3.Client
	PostsTable   string
	ContentBkt   string
}

func contentKey(id string) string { return fmt.Sprintf("posts/%s.html", id) }

func (s *Store) Put(ctx context.Context, p *Post) error {
	if p.ContentKey == "" {
		p.ContentKey = contentKey(p.ID)
	}
	put, err := s.S3.PutObject(ctx, &s3.PutObjectInput{
		Bucket:      aws.String(s.ContentBkt),
		Key:         aws.String(p.ContentKey),
		Body:        strings.NewReader(p.Content),
		ContentType: aws.String("text/html; charset=utf-8"),
	})
	if err != nil {
		return fmt.Errorf("put content: %w", err)
	}
	if put.VersionId != nil {
		p.ContentS3Ver = *put.VersionId
	}
	item, err := attributevalue.MarshalMap(p)
	if err != nil {
		return fmt.Errorf("marshal: %w", err)
	}
	_, err = s.Dynamo.PutItem(ctx, &dynamodb.PutItemInput{
		TableName: aws.String(s.PostsTable),
		Item:      item,
	})
	return err
}

func (s *Store) Get(ctx context.Context, id string, withContent bool) (*Post, error) {
	out, err := s.Dynamo.GetItem(ctx, &dynamodb.GetItemInput{
		TableName: aws.String(s.PostsTable),
		Key: map[string]types.AttributeValue{
			"post_id": &types.AttributeValueMemberS{Value: id},
		},
	})
	if err != nil {
		return nil, err
	}
	if out.Item == nil {
		return nil, nil
	}
	var p Post
	if err := attributevalue.UnmarshalMap(out.Item, &p); err != nil {
		return nil, err
	}
	if withContent {
		body, err := s.fetchContent(ctx, p.ContentKey, "")
		if err != nil {
			return nil, err
		}
		p.Content = body
	}
	return &p, nil
}

func (s *Store) GetVersion(ctx context.Context, id, version string) (*Post, error) {
	p, err := s.Get(ctx, id, false)
	if err != nil || p == nil {
		return p, err
	}
	body, err := s.fetchContent(ctx, p.ContentKey, version)
	if err != nil {
		return nil, err
	}
	p.Content = body
	p.ContentS3Ver = version
	return p, nil
}

func (s *Store) fetchContent(ctx context.Context, key, version string) (string, error) {
	in := &s3.GetObjectInput{Bucket: aws.String(s.ContentBkt), Key: aws.String(key)}
	if version != "" {
		in.VersionId = aws.String(version)
	}
	out, err := s.S3.GetObject(ctx, in)
	if err != nil {
		return "", fmt.Errorf("get content: %w", err)
	}
	defer out.Body.Close()
	buf := new(bytes.Buffer)
	if _, err := buf.ReadFrom(out.Body); err != nil {
		return "", err
	}
	return buf.String(), nil
}

func (s *Store) ListPublished(ctx context.Context, limit int32) ([]Post, error) {
	if limit <= 0 {
		limit = 50
	}
	out, err := s.Dynamo.Query(ctx, &dynamodb.QueryInput{
		TableName:              aws.String(s.PostsTable),
		IndexName:              aws.String("status-updated-index"),
		KeyConditionExpression: aws.String("#s = :s"),
		ExpressionAttributeNames: map[string]string{
			"#s": "status",
		},
		ExpressionAttributeValues: map[string]types.AttributeValue{
			":s": &types.AttributeValueMemberS{Value: StatusPublished},
		},
		ScanIndexForward: aws.Bool(false),
		Limit:            aws.Int32(limit),
	})
	if err != nil {
		return nil, err
	}
	var posts []Post
	if err := attributevalue.UnmarshalListOfMaps(out.Items, &posts); err != nil {
		return nil, err
	}
	return posts, nil
}

// ListPublishedBySeason returns posts assigned to seasonID. Posts with an
// empty season_id are also included so that newly-created posts which haven't
// been explicitly assigned still surface on the current season's home — no
// post is ever silently invisible.
func (s *Store) ListPublishedBySeason(ctx context.Context, seasonID string, limit int32) ([]Post, error) {
	all, err := s.ListPublished(ctx, 200)
	if err != nil {
		return nil, err
	}
	out := make([]Post, 0, len(all))
	for _, p := range all {
		if p.SeasonID == seasonID || p.SeasonID == "" {
			out = append(out, p)
		}
	}
	if limit > 0 && int32(len(out)) > limit {
		out = out[:limit]
	}
	return out, nil
}

func (s *Store) ListAll(ctx context.Context, limit int32) ([]Post, error) {
	if limit <= 0 {
		limit = 100
	}
	out, err := s.Dynamo.Scan(ctx, &dynamodb.ScanInput{
		TableName: aws.String(s.PostsTable),
		Limit:     aws.Int32(limit),
	})
	if err != nil {
		return nil, err
	}
	var posts []Post
	if err := attributevalue.UnmarshalListOfMaps(out.Items, &posts); err != nil {
		return nil, err
	}
	return posts, nil
}

func (s *Store) Delete(ctx context.Context, id string) error {
	_, err := s.Dynamo.DeleteItem(ctx, &dynamodb.DeleteItemInput{
		TableName: aws.String(s.PostsTable),
		Key: map[string]types.AttributeValue{
			"post_id": &types.AttributeValueMemberS{Value: id},
		},
	})
	return err
}

func (s *Store) ListVersions(ctx context.Context, id string) ([]map[string]string, error) {
	key := contentKey(id)
	out, err := s.S3.ListObjectVersions(ctx, &s3.ListObjectVersionsInput{
		Bucket: aws.String(s.ContentBkt),
		Prefix: aws.String(key),
	})
	if err != nil {
		return nil, err
	}
	versions := make([]map[string]string, 0, len(out.Versions))
	for _, v := range out.Versions {
		if v.Key == nil || *v.Key != key {
			continue
		}
		versions = append(versions, map[string]string{
			"version_id":     aws.ToString(v.VersionId),
			"last_modified":  v.LastModified.UTC().Format(time.RFC3339),
			"is_latest":      fmt.Sprintf("%t", aws.ToBool(v.IsLatest)),
			"size":           fmt.Sprintf("%d", aws.ToInt64(v.Size)),
		})
	}
	return versions, nil
}

func IsNotFound(err error) bool {
	return err != nil && strings.Contains(err.Error(), "NoSuchKey")
}
