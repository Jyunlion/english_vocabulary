package config

import (
	"errors"
	"fmt"
	"strconv"
	"time"
)

const minPasswordLength = 12

type Config struct {
	Port          int
	DatabaseURL   string
	OwnerPassword string
	AudioDir      string
	StaticDir     string
	CookieSecure  bool
	Zone          *time.Location
}

func Load(getenv func(string) string) (Config, error) {
	cfg := Config{
		Port:          8080,
		DatabaseURL:   getenv("DATABASE_URL"),
		OwnerPassword: getenv("OWNER_PASSWORD"),
		AudioDir:      getenv("AUDIO_DIR"),
		StaticDir:     getenv("STATIC_DIR"),
		CookieSecure:  true,
	}
	var problems []error
	if raw := getenv("PORT"); raw != "" {
		port, err := strconv.Atoi(raw)
		if err != nil || port < 1 || port > 65535 {
			problems = append(problems, fmt.Errorf("PORT must be between 1 and 65535, got %q", raw))
		}
		cfg.Port = port
	}
	if cfg.DatabaseURL == "" {
		problems = append(problems, errors.New("DATABASE_URL is required"))
	}
	if len(cfg.OwnerPassword) < minPasswordLength {
		problems = append(problems, fmt.Errorf("OWNER_PASSWORD needs at least %d characters", minPasswordLength))
	}
	if cfg.AudioDir == "" {
		problems = append(problems, errors.New("AUDIO_DIR is required"))
	}
	if raw := getenv("COOKIE_SECURE"); raw != "" {
		secure, err := strconv.ParseBool(raw)
		if err != nil {
			problems = append(problems, fmt.Errorf("COOKIE_SECURE must be true or false, got %q", raw))
		}
		cfg.CookieSecure = secure
	}
	zone := getenv("TIME_ZONE")
	if zone == "" {
		zone = "Asia/Taipei"
	}
	var err error
	if cfg.Zone, err = time.LoadLocation(zone); err != nil {
		problems = append(problems, fmt.Errorf("TIME_ZONE: %w", err))
	}
	return cfg, errors.Join(problems...)
}
