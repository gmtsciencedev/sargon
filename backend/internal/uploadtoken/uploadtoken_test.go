package uploadtoken

import (
	"testing"
	"time"
)

func TestConsumeOnce(t *testing.T) {
	s := New(time.Minute)
	tok, _ := s.Mint(Grant{Username: "alice", Namespace: "/docs/", Name: "a.svg"})
	g, ok := s.Consume(tok)
	if !ok || g.Username != "alice" || g.Name != "a.svg" {
		t.Fatalf("first consume = %+v, %v", g, ok)
	}
	if _, ok := s.Consume(tok); ok {
		t.Fatal("second consume succeeded")
	}
}

func TestExpired(t *testing.T) {
	s := New(time.Minute)
	now := time.Unix(1000, 0)
	s.now = func() time.Time { return now }
	tok, _ := s.Mint(Grant{Username: "alice", Namespace: "/", Name: "a.png"})
	now = now.Add(time.Minute)
	if _, ok := s.Consume(tok); ok {
		t.Fatal("expired grant consumed")
	}
}

func TestUnknown(t *testing.T) {
	if _, ok := New(time.Minute).Consume("nope"); ok {
		t.Fatal("unknown token consumed")
	}
}
