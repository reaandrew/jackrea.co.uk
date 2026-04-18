package store

import (
	"context"
	"fmt"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
)

const (
	SeasonStatusActive   = "active"
	SeasonStatusUpcoming = "upcoming"
	SeasonStatusArchived = "archived"
)

type DeckCategory struct {
	Key  string `dynamodbav:"key" json:"key"`
	Name string `dynamodbav:"name" json:"name"`
}

type PromptVersion struct {
	Saved  time.Time `dynamodbav:"saved" json:"saved"`
	Prompt string    `dynamodbav:"prompt" json:"prompt"`
	Notes  string    `dynamodbav:"notes,omitempty" json:"notes,omitempty"`
}

type BrandColors struct {
	Bg     string `dynamodbav:"bg,omitempty" json:"bg,omitempty"`
	Accent string `dynamodbav:"accent,omitempty" json:"accent,omitempty"`
	Ink    string `dynamodbav:"ink,omitempty" json:"ink,omitempty"`
	Glow   string `dynamodbav:"glow,omitempty" json:"glow,omitempty"`
	Muted  string `dynamodbav:"muted,omitempty" json:"muted,omitempty"`
}

type Season struct {
	ID            string          `dynamodbav:"season_id" json:"id"`
	Number        int             `dynamodbav:"number" json:"number"`
	Title         string          `dynamodbav:"title" json:"title"`
	Slug          string          `dynamodbav:"slug" json:"slug"`
	Status        string          `dynamodbav:"status" json:"status"`
	Description   string          `dynamodbav:"description,omitempty" json:"description,omitempty"`
	HeroImage     string          `dynamodbav:"hero_image,omitempty" json:"hero_image,omitempty"`
	HeadingFont   string          `dynamodbav:"heading_font,omitempty" json:"heading_font,omitempty"`
	BodyFont      string          `dynamodbav:"body_font,omitempty" json:"body_font,omitempty"`
	ScriptFont    string          `dynamodbav:"script_font,omitempty" json:"script_font,omitempty"`
	BrandColors   BrandColors     `dynamodbav:"brand_colors,omitempty" json:"brand_colors,omitempty"`
	Decks         []DeckCategory  `dynamodbav:"decks,omitempty" json:"decks,omitempty"`
	LaunchDate    string          `dynamodbav:"launch_date,omitempty" json:"launch_date,omitempty"`
	Prompt        string          `dynamodbav:"prompt,omitempty" json:"prompt,omitempty"`
	PromptNotes   string          `dynamodbav:"prompt_notes,omitempty" json:"prompt_notes,omitempty"`
	PromptHistory []PromptVersion `dynamodbav:"prompt_history,omitempty" json:"prompt_history,omitempty"`
	Created       time.Time       `dynamodbav:"created" json:"created"`
	Updated       time.Time       `dynamodbav:"updated" json:"updated"`
}

type SeasonStore struct {
	Dynamo *dynamodb.Client
	Table  string
}

func (s *SeasonStore) Put(ctx context.Context, season *Season) error {
	item, err := attributevalue.MarshalMap(season)
	if err != nil {
		return fmt.Errorf("marshal: %w", err)
	}
	_, err = s.Dynamo.PutItem(ctx, &dynamodb.PutItemInput{
		TableName: aws.String(s.Table),
		Item:      item,
	})
	return err
}

func (s *SeasonStore) Get(ctx context.Context, id string) (*Season, error) {
	out, err := s.Dynamo.GetItem(ctx, &dynamodb.GetItemInput{
		TableName: aws.String(s.Table),
		Key: map[string]types.AttributeValue{
			"season_id": &types.AttributeValueMemberS{Value: id},
		},
	})
	if err != nil {
		return nil, err
	}
	if out.Item == nil {
		return nil, nil
	}
	var sn Season
	if err := attributevalue.UnmarshalMap(out.Item, &sn); err != nil {
		return nil, err
	}
	return &sn, nil
}

func (s *SeasonStore) List(ctx context.Context) ([]Season, error) {
	out, err := s.Dynamo.Scan(ctx, &dynamodb.ScanInput{
		TableName: aws.String(s.Table),
	})
	if err != nil {
		return nil, err
	}
	var seasons []Season
	if err := attributevalue.UnmarshalListOfMaps(out.Items, &seasons); err != nil {
		return nil, err
	}
	return seasons, nil
}

func (s *SeasonStore) Active(ctx context.Context) (*Season, error) {
	out, err := s.Dynamo.Query(ctx, &dynamodb.QueryInput{
		TableName:              aws.String(s.Table),
		IndexName:              aws.String("status-index"),
		KeyConditionExpression: aws.String("#s = :s"),
		ExpressionAttributeNames: map[string]string{
			"#s": "status",
		},
		ExpressionAttributeValues: map[string]types.AttributeValue{
			":s": &types.AttributeValueMemberS{Value: SeasonStatusActive},
		},
		Limit: aws.Int32(1),
	})
	if err != nil {
		return nil, err
	}
	if len(out.Items) == 0 {
		return nil, nil
	}
	var sn Season
	if err := attributevalue.UnmarshalMap(out.Items[0], &sn); err != nil {
		return nil, err
	}
	return &sn, nil
}

func (s *SeasonStore) ClearActive(ctx context.Context, exceptID string) error {
	all, err := s.List(ctx)
	if err != nil {
		return err
	}
	for _, sn := range all {
		if sn.Status != SeasonStatusActive || sn.ID == exceptID {
			continue
		}
		sn.Status = SeasonStatusArchived
		sn.Updated = time.Now().UTC()
		if err := s.Put(ctx, &sn); err != nil {
			return err
		}
	}
	return nil
}

func (s *SeasonStore) Delete(ctx context.Context, id string) error {
	_, err := s.Dynamo.DeleteItem(ctx, &dynamodb.DeleteItemInput{
		TableName: aws.String(s.Table),
		Key: map[string]types.AttributeValue{
			"season_id": &types.AttributeValueMemberS{Value: id},
		},
	})
	return err
}
