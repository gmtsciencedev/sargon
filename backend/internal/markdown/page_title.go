package markdown

import (
	"regexp"
	"strings"
)

// pageVarRe matches {{NAME}} and {{NAME:fallback}}.
var pageVarRe = regexp.MustCompile(`\{\{([a-zA-Z_][a-zA-Z0-9_.]*)(?::([^}]*))?\}\}`)

// PageTitle returns the title of the page at canonical path pagePath: its
// first H1, with {{field}} variables of its database row and the path
// variables {{ID}}, {{PATH}} and {{PAGE}} resolved as view mode shows them.
// Use it wherever a page's title is listed (site map, search, backlinks).
func PageTitle(content, pagePath string) string {
	title := ExtractTitle(content)
	if !strings.Contains(title, "{{") {
		return title
	}
	title = ResolveTemplateVars(title, content)
	return ResolvePathVars(title, pagePath)
}

// ResolvePathVars replaces the variables derived from the page path, with
// the values the frontend gives them in view mode (core_nodes.ts and
// database.ts, resolveGlobalVar):
//
//	{{ID}}   the page path without trailing slash: /cr/strategy/2026-11-17
//	{{PATH}} its namespace: /cr/strategy (a namespace index is its own)
//	{{PAGE}} the last path segment, "_" shown as a space: 2026-11-17
//
// Other variables are left as written.
func ResolvePathVars(text, pagePath string) string {
	if !strings.Contains(text, "{{") {
		return text
	}
	isNs := strings.HasSuffix(pagePath, "/")
	trimmed := strings.Trim(pagePath, "/")
	id, ns, page := "/", "/", "index"
	if trimmed != "" {
		id = "/" + trimmed
		segs := strings.Split(trimmed, "/")
		page = strings.ReplaceAll(segs[len(segs)-1], "_", " ")
		if isNs {
			ns = id
		} else if len(segs) > 1 {
			ns = "/" + strings.Join(segs[:len(segs)-1], "/")
		}
	}
	return pageVarRe.ReplaceAllStringFunc(text, func(match string) string {
		m := pageVarRe.FindStringSubmatch(match)
		switch m[1] {
		case "ID":
			return id
		case "PATH":
			return ns
		case "PAGE":
			return page
		}
		return match
	})
}
