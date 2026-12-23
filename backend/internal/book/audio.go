package book

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"regexp"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	MaxTrack      = 999
	MaxAudioBytes = 8 << 20
)

var ErrNotMP3 = errors.New("content is not an MP3 file")

var trackFileName = regexp.MustCompile(`^\d{3}\.mp3$`)

type AudioTrack struct {
	Track     int       `json:"track"`
	Hash      string    `json:"hash"`
	UpdatedAt time.Time `json:"-"`
}

func TrackFromFileName(path string) (int, error) {
	name := filepath.Base(path)
	if !trackFileName.MatchString(name) {
		return 0, fmt.Errorf("audio file name must be three digits like 001.mp3, got %q", name)
	}
	return strconv.Atoi(name[:3])
}

func (s *Store) SaveAudio(ctx context.Context, track int, content []byte) error {
	if !isMP3(content) {
		return ErrNotMP3
	}
	_, err := s.pool.Exec(ctx, `
		INSERT INTO audio_tracks (track, content) VALUES ($1, $2)
		ON CONFLICT (track) DO UPDATE SET content = excluded.content, updated_at = now()
		WHERE audio_tracks.content_hash <> excluded.content_hash`, track, content)
	if err != nil {
		return fmt.Errorf("save audio track %d: %w", track, err)
	}
	return nil
}

func (s *Store) AudioTracks(ctx context.Context) ([]AudioTrack, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT track, encode(content_hash, 'hex'), updated_at FROM audio_tracks ORDER BY track`)
	if err != nil {
		return nil, fmt.Errorf("list audio tracks: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[AudioTrack])
}

func (s *Store) AudioTrack(ctx context.Context, track int) (AudioTrack, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT track, encode(content_hash, 'hex'), updated_at FROM audio_tracks WHERE track = $1`, track)
	if err != nil {
		return AudioTrack{}, fmt.Errorf("find audio track %d: %w", track, err)
	}
	found, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[AudioTrack])
	if errors.Is(err, pgx.ErrNoRows) {
		return AudioTrack{}, ErrNotFound
	}
	return found, err
}

func (s *Store) AudioContent(ctx context.Context, track int) ([]byte, error) {
	var content []byte
	err := s.pool.QueryRow(ctx, `SELECT content FROM audio_tracks WHERE track = $1`, track).Scan(&content)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("read audio track %d: %w", track, err)
	}
	return content, nil
}

func isMP3(content []byte) bool {
	hasTag := bytes.HasPrefix(content, []byte("ID3"))
	hasFrameSync := len(content) > 2 && content[0] == 0xFF && content[1]&0xE0 == 0xE0
	return hasTag || hasFrameSync
}
