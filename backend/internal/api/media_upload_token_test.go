package api

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"sargon/backend/internal/auth"
	"sargon/backend/internal/storage"
	"sargon/backend/internal/uploadtoken"
)

func newTokenUploadServer(t *testing.T) (*Server, string, http.Handler) {
	t.Helper()
	root := t.TempDir()
	ms, err := storage.NewMediaFileStore(root)
	if err != nil {
		t.Fatal(err)
	}
	s := &Server{mediaStore: ms, uploadTokens: uploadtoken.New(time.Minute)}
	r := chi.NewRouter()
	r.Post("/api/media-upload/{token}", s.handleUploadMediaWithToken)
	return s, root, r
}

func postFile(t *testing.T, h http.Handler, token, filename string, body []byte) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	fw, _ := mw.CreateFormFile("file", filename)
	fw.Write(body)
	mw.Close()
	req := httptest.NewRequest(http.MethodPost, "/api/media-upload/"+token, &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

// The grant names the stored path, whatever the local file is called; the
// response carries the digest of the bytes received; a second use fails.
func TestUploadWithToken_StoresOnceUnderGrantedName(t *testing.T) {
	s, root, h := newTokenUploadServer(t)
	body := []byte(`<svg xmlns="http://www.w3.org/2000/svg"/>`)
	tok, _ := s.uploadTokens.Mint(uploadtoken.Grant{Username: "alice", Namespace: "/study/", Name: "fig.svg"})

	rec := postFile(t, h, tok, "local-name.svg", body)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d: %s", rec.Code, rec.Body.String())
	}
	got, err := os.ReadFile(filepath.Join(root, "study", "fig.svg"))
	if err != nil || !bytes.Equal(got, body) {
		t.Fatalf("stored file = %q, %v", got, err)
	}
	var out struct {
		SHA256 string `json:"sha256"`
	}
	json.Unmarshal(rec.Body.Bytes(), &out)
	sum := sha256.Sum256(body)
	if out.SHA256 != hex.EncodeToString(sum[:]) {
		t.Errorf("sha256 = %s", out.SHA256)
	}

	if rec := postFile(t, h, tok, "fig.svg", body); rec.Code != http.StatusUnauthorized {
		t.Errorf("reuse: status %d, want 401", rec.Code)
	}
}

func TestUploadWithToken_UnknownToken(t *testing.T) {
	_, _, h := newTokenUploadServer(t)
	if rec := postFile(t, h, "deadbeef", "a.svg", []byte("x")); rec.Code != http.StatusUnauthorized {
		t.Errorf("status %d, want 401", rec.Code)
	}
}

// Edit rights are checked again at upload time.
func TestUploadWithToken_RechecksACL(t *testing.T) {
	s, root, h := newTokenUploadServer(t)
	meta := t.TempDir()
	acl, err := auth.NewACLStore(filepath.Join(meta, "acl"))
	if err != nil {
		t.Fatal(err)
	}
	if err := acl.Replace([]auth.ACLRule{
		{Pattern: ".*", SubjectType: "user", Subject: "alice", Permissions: []string{"view"}},
		{Pattern: ".*", SubjectType: "special", Subject: "@ai", Permissions: []string{"view", "edit"}},
	}); err != nil {
		t.Fatal(err)
	}
	users, err := auth.NewUserStore(filepath.Join(meta, "users"))
	if err != nil {
		t.Fatal(err)
	}
	s.aclStore, s.userStore = acl, users
	tok, _ := s.uploadTokens.Mint(uploadtoken.Grant{Username: "alice", Namespace: "/study/", Name: "fig.svg"})
	if rec := postFile(t, h, tok, "fig.svg", []byte("x")); rec.Code != http.StatusForbidden {
		t.Fatalf("status %d, want 403", rec.Code)
	}
	if _, err := os.Stat(filepath.Join(root, "study", "fig.svg")); err == nil {
		t.Error("file stored despite the refusal")
	}
}
