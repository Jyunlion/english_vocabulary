package config

import (
	"maps"
	"strings"
	"testing"
)

func env(overrides map[string]string) func(string) string {
	values := map[string]string{
		"DATABASE_URL":   "postgres://localhost/test",
		"OWNER_PASSWORD": "a-long-password",
		"AUDIO_DIR":      "/audio",
	}
	maps.Copy(values, overrides)
	return func(key string) string { return values[key] }
}

func TestLoadUsesDefaults(t *testing.T) {
	cfg, err := Load(env(nil))
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Port != 8080 || !cfg.CookieSecure || cfg.Zone.String() != "Asia/Taipei" {
		t.Fatalf("got %+v", cfg)
	}
}

func TestLoadRejectsInvalidValues(t *testing.T) {
	for key, value := range map[string]string{
		"PORT":           "70000",
		"DATABASE_URL":   "",
		"OWNER_PASSWORD": "short",
		"AUDIO_DIR":      "",
		"COOKIE_SECURE":  "maybe",
		"TIME_ZONE":      "Nowhere/City",
	} {
		_, err := Load(env(map[string]string{key: value}))
		if err == nil || !strings.Contains(err.Error(), key) {
			t.Errorf("%s=%q: got error %v", key, value, err)
		}
	}
}
