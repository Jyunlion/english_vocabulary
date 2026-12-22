package config

import (
	"fmt"
	"strconv"
)

type Config struct {
	Port int
}

func Load(getenv func(string) string) (Config, error) {
	port := 8080
	if raw := getenv("PORT"); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed < 1 || parsed > 65535 {
			return Config{}, fmt.Errorf("PORT must be between 1 and 65535, got %q", raw)
		}
		port = parsed
	}
	return Config{Port: port}, nil
}
