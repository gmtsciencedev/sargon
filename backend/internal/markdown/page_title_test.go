package markdown

import "testing"

func TestPageTitleResolvesPathVars(t *testing.T) {
	cases := []struct{ content, path, want string }{
		{"# Compte rendu {{PAGE}}\n", "/cr/strategy/2026-11-17", "Compte rendu 2026-11-17"},
		{"# {{PAGE}}\n", "/docs/user_guide", "user guide"},
		{"# {{PAGE}} in {{PATH}}\n", "/docs/guide", "guide in /docs"},
		{"# {{PAGE}} in {{PATH}}\n", "/docs/", "docs in /docs"},
		{"# {{ID}}\n", "/a/b", "/a/b"},
		{"# {{PAGE}} at {{PATH}}\n", "/top", "top at /"},
		{"# {{PAGE}}\n", "/", "index"},
		{"# {{VERSION}} {{PAGE:x}}\n", "/p", "{{VERSION}} p"},
		{"# Plain\n", "/p", "Plain"},
	}
	for _, c := range cases {
		if got := PageTitle(c.content, c.path); got != c.want {
			t.Errorf("PageTitle(%q, %q) = %q, want %q", c.content, c.path, got, c.want)
		}
	}
}
