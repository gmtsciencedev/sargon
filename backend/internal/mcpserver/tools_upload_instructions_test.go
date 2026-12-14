package mcpserver

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	mcpgo "github.com/mark3labs/mcp-go/mcp"
	mcpsrv "github.com/mark3labs/mcp-go/server"

	"sargon/backend/internal/auth"
	"sargon/backend/internal/uploadtoken"
)

// The command mints a single-use grant for the caller and the path, and
// carries no credential other than that grant.
func TestUploadInstructions_MintsGrant(t *testing.T) {
	deps, ctxFor := depsForTest(t)
	if err := deps.ACL.Replace([]auth.ACLRule{
		{Pattern: ".*", SubjectType: "user", Subject: "editor_user", Permissions: []string{"view", "edit"}},
		{Pattern: ".*", SubjectType: "special", Subject: "@ai", Permissions: []string{"view", "edit"}},
	}); err != nil {
		t.Fatal(err)
	}
	deps.UploadTokens = uploadtoken.New(time.Minute)
	deps.SiteBaseURL = "https://wiki.example"

	srv := mcpsrv.NewMCPServer("test", "0")
	registerUploadAttachmentInstructionsTool(srv, deps)
	req := mcpgo.CallToolRequest{}
	req.Params.Arguments = map[string]any{"path": "/study/fig.svg"}
	res, err := srv.GetTool("upload_attachment_instructions").Handler(ctxFor("editor_user"), req)
	if err != nil || res.IsError {
		t.Fatalf("tool failed: %v %+v", err, res)
	}
	var out struct {
		Curl string `json:"curl_command"`
		URL  string `json:"upload_url"`
	}
	if err := json.Unmarshal([]byte(res.Content[0].(mcpgo.TextContent).Text), &out); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(out.Curl, "Authorization") || strings.Contains(out.Curl, "$") {
		t.Errorf("command needs a credential: %s", out.Curl)
	}
	prefix := "https://wiki.example/api/media-upload/"
	if !strings.HasPrefix(out.URL, prefix) {
		t.Fatalf("upload_url = %s", out.URL)
	}
	g, ok := deps.UploadTokens.Consume(strings.TrimPrefix(out.URL, prefix))
	if !ok || g.Username != "editor_user" || g.Namespace != "/study/" || g.Name != "fig.svg" || g.Overwrite {
		t.Errorf("grant = %+v, %v", g, ok)
	}
}

// No grant is minted when the AI may not edit the namespace.
func TestUploadInstructions_DeniedWithoutAIEdit(t *testing.T) {
	deps, ctxFor := depsForTest(t)
	if err := deps.ACL.Replace([]auth.ACLRule{
		{Pattern: ".*", SubjectType: "user", Subject: "editor_user", Permissions: []string{"view", "edit"}},
		{Pattern: ".*", SubjectType: "special", Subject: "@ai", Permissions: []string{"view"}},
	}); err != nil {
		t.Fatal(err)
	}
	deps.UploadTokens = uploadtoken.New(time.Minute)
	srv := mcpsrv.NewMCPServer("test", "0")
	registerUploadAttachmentInstructionsTool(srv, deps)
	req := mcpgo.CallToolRequest{}
	req.Params.Arguments = map[string]any{"path": "/study/fig.svg"}
	res, _ := srv.GetTool("upload_attachment_instructions").Handler(ctxFor("editor_user"), req)
	if !res.IsError {
		t.Fatalf("tool succeeded without @ai edit")
	}
}
