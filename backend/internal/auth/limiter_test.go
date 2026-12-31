package auth

import (
	"strconv"
	"testing"
	"time"
)

func TestClientsAreForgottenOnceTheyRested(t *testing.T) {
	limiter := newClientLimiter()
	now := time.Now()
	for i := range forgetClientsAt {
		if !limiter.allow(strconv.Itoa(i), now) {
			t.Fatalf("client %d was refused", i)
		}
	}
	if limiter.allow("one too many", now) {
		t.Fatal("there is no end to the clients that are remembered")
	}
	if !limiter.allow("later", now.Add(attemptEvery)) {
		t.Fatal("clients that rested still take up room")
	}
}
