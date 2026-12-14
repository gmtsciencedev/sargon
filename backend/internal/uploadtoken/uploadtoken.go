// Package uploadtoken issues short-lived, single-use grants to upload one
// attachment over plain HTTP.
//
// An MCP client authenticates with a bearer token that lives in the client's
// configuration, out of reach of the agent's own shell. The MCP tool
// upload_attachment_instructions mints a grant here for the caller it has
// already authenticated; the returned curl command carries the grant in its
// URL and needs no other secret. A grant names one user, one attachment path
// and the overwrite choice; it is consumed by its first use and expires after
// its TTL. Grants live in memory: a restart drops them.
package uploadtoken

import (
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"
)

// DefaultTTL is how long a grant stays usable after it is minted.
const DefaultTTL = 10 * time.Minute

// Grant is the right to upload one attachment.
type Grant struct {
	Username  string    // user the upload is attributed to and checked against
	Namespace string    // canonical namespace, e.g. "/docs/" or "/"
	Name      string    // file name inside the namespace, with extension
	Overwrite bool      // replace an existing file at that path
	Expires   time.Time // set by Mint
}

// Store holds outstanding grants.
type Store struct {
	mu     sync.Mutex
	grants map[string]Grant
	ttl    time.Duration
	now    func() time.Time
}

// New returns a store whose grants expire after ttl.
func New(ttl time.Duration) *Store {
	return &Store{grants: map[string]Grant{}, ttl: ttl, now: time.Now}
}

// Mint records g and returns its token (64 hex characters) and expiry.
func (s *Store) Mint(g Grant) (string, time.Time) {
	var b [32]byte
	if _, err := rand.Read(b[:]); err != nil {
		panic("uploadtoken: crypto/rand failed: " + err.Error())
	}
	token := hex.EncodeToString(b[:])

	s.mu.Lock()
	defer s.mu.Unlock()
	now := s.now()
	s.pruneLocked(now)
	g.Expires = now.Add(s.ttl)
	s.grants[token] = g
	return token, g.Expires
}

// Consume removes the grant for token and returns it. It reports false for
// an unknown, already used or expired token.
func (s *Store) Consume(token string) (Grant, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	g, ok := s.grants[token]
	if !ok {
		return Grant{}, false
	}
	delete(s.grants, token)
	if !s.now().Before(g.Expires) {
		return Grant{}, false
	}
	return g, true
}

func (s *Store) pruneLocked(now time.Time) {
	for t, g := range s.grants {
		if !now.Before(g.Expires) {
			delete(s.grants, t)
		}
	}
}
