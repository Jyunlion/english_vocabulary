package config

import "testing"

func env(values map[string]string) func(string) string {
	return func(key string) string { return values[key] }
}

func TestLoadUsesDefaultPort(t *testing.T) {
	cfg, err := Load(env(nil))
	if err != nil || cfg.Port != 8080 {
		t.Fatalf("got %+v, %v", cfg, err)
	}
}

func TestLoadRejectsInvalidPort(t *testing.T) {
	for _, port := range []string{"abc", "0", "70000"} {
		if _, err := Load(env(map[string]string{"PORT": port})); err == nil {
			t.Errorf("port %q accepted", port)
		}
	}
}
