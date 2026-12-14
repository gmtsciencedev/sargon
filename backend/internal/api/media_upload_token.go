package api

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"

	"sargon/backend/internal/storage"
)

// maxTokenUploadBytes caps the request body of a granted upload; the media
// store's own limits apply to the file inside it.
const maxTokenUploadBytes = 64 << 20

// handleUploadMediaWithToken stores one attachment under a grant minted by
// upload_attachment_instructions. The grant fixes the user, the path and
// the overwrite choice; the multipart part's filename is ignored. The
// grant's user must still hold edit permission on the namespace, for
// themselves and for AI writes, at the time of the upload.
func (s *Server) handleUploadMediaWithToken(w http.ResponseWriter, r *http.Request) {
	grant, ok := s.uploadTokens.Consume(chi.URLParam(r, "token"))
	if !ok {
		writeError(w, http.StatusUnauthorized, "upload token unknown, already used or expired — call upload_attachment_instructions again for a fresh command")
		return
	}
	if s.aclStore != nil {
		groups := s.getUserGroups(grant.Username)
		if !s.aclStore.CheckPermission(grant.Username, groups, grant.Namespace, "edit") ||
			!s.aclStore.CheckAIPermission(grant.Namespace, "edit") {
			writeError(w, http.StatusForbidden, "access denied: no edit permission on "+grant.Namespace)
			return
		}
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxTokenUploadBytes)
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		writeError(w, http.StatusBadRequest, "invalid multipart form")
		return
	}
	file, _, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "missing file field")
		return
	}
	defer file.Close()

	h := sha256.New()
	entry, err := s.mediaStore.Put(strings.Trim(grant.Namespace, "/"), grant.Name, io.TeeReader(file, h), grant.Overwrite, grant.Username)
	if errors.Is(err, storage.ErrMediaConflict) {
		writeError(w, http.StatusConflict, "media file already exists — call upload_attachment_instructions with overwrite=true")
		return
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"entry":  entry,
		"sha256": hex.EncodeToString(h.Sum(nil)),
	})
}
