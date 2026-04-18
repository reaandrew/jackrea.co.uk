package store

import (
	"context"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
)

type TokenStore struct {
	Dynamo *dynamodb.Client
	Table  string
}

func (t *TokenStore) Save(ctx context.Context, token string, expires time.Time) error {
	_, err := t.Dynamo.PutItem(ctx, &dynamodb.PutItemInput{
		TableName: aws.String(t.Table),
		Item: map[string]types.AttributeValue{
			"token":      &types.AttributeValueMemberS{Value: token},
			"expires_at": &types.AttributeValueMemberN{Value: numString(expires.Unix())},
		},
	})
	return err
}

func (t *TokenStore) Exists(ctx context.Context, token string) (bool, error) {
	out, err := t.Dynamo.GetItem(ctx, &dynamodb.GetItemInput{
		TableName: aws.String(t.Table),
		Key: map[string]types.AttributeValue{
			"token": &types.AttributeValueMemberS{Value: token},
		},
	})
	if err != nil {
		return false, err
	}
	return out.Item != nil, nil
}

func (t *TokenStore) Delete(ctx context.Context, token string) error {
	_, err := t.Dynamo.DeleteItem(ctx, &dynamodb.DeleteItemInput{
		TableName: aws.String(t.Table),
		Key: map[string]types.AttributeValue{
			"token": &types.AttributeValueMemberS{Value: token},
		},
	})
	return err
}

func numString(n int64) string {
	return formatInt(n)
}

func formatInt(n int64) string {
	const digits = "0123456789"
	if n == 0 {
		return "0"
	}
	neg := n < 0
	if neg {
		n = -n
	}
	buf := make([]byte, 0, 20)
	for n > 0 {
		buf = append([]byte{digits[n%10]}, buf...)
		n /= 10
	}
	if neg {
		return "-" + string(buf)
	}
	return string(buf)
}
