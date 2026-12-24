package postgres

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
)

const (
	characterNotInRepertoire      = "22021"
	untranslatableCharacterEscape = "22P05"
)

func IsUnstorableText(err error) bool {
	var refused *pgconn.PgError
	return errors.As(err, &refused) && (refused.Code == characterNotInRepertoire || refused.Code == untranslatableCharacterEscape)
}
