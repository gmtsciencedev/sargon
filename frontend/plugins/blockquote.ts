import type { Plugin as WikiPlugin, NodePropertySpec } from "../compiler/registry"

const VALID_CLASSES = ["tip", "note", "important", "warning", "custom"]
const VALID_ICONS = ["lightbulb", "info", "warning", "important"]
const VALID_ALIGNS = ["left", "center", "right"]
const VALID_WRAPS = ["left", "right"]

function normalizeBlockquoteWidth(raw: string): string | null {
  const value = String(raw ?? "")
    .trim()
    .toLowerCase()
  if (!value) return null
  const pct = value.match(/^(\d+)%$/)
  if (pct) {
    const n = Number(pct[1])
    if (n > 0) return `${n}%`
    throw new Error("Width percent must be > 0")
  }
  const px = value.match(/^(\d+)px$/)
  if (px) {
    const n = Number(px[1])
    if (n > 0) return `${n}px`
    throw new Error("Width in px must be > 0")
  }
  throw new Error(`Invalid width "${raw}". Expected 80% or 400px.`)
}

function normalizeColor(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) return trimmed
  if (/^[a-zA-Z]+$/.test(trimmed)) return trimmed
  throw new Error(`Invalid color "${raw}". Use hex (#abc or #aabbcc) or a named color.`)
}

const isCustom = (attrs: Record<string, any>) => attrs.class === "custom"

const blockquoteProperties: NodePropertySpec[] = [
  {
    name: "class",
    label: "Class",
    default: null,
    parse: (raw: string) => {
      const trimmed = raw.trim().toLowerCase()
      if (!trimmed) return null
      if (!VALID_CLASSES.includes(trimmed)) {
        throw new Error(`Unknown class "${trimmed}". Use: ${VALID_CLASSES.join(", ")}`)
      }
      return trimmed
    },
    serialize: (value: string | null) => String(value ?? ""),
    options: [
      { value: "", label: "(none)" },
      { value: "tip", label: "Tip" },
      { value: "note", label: "Note" },
      { value: "important", label: "Important" },
      { value: "warning", label: "Warning" },
      { value: "custom", label: "Custom" },
    ],
  },
  {
    name: "color",
    label: "Color",
    default: null,
    parse: normalizeColor,
    serialize: (value: string | null) => String(value ?? ""),
    visible: isCustom,
  },
  {
    name: "icon",
    label: "Icon",
    default: null,
    parse: (raw: string) => {
      const trimmed = raw.trim().toLowerCase()
      if (!trimmed) return null
      if (!VALID_ICONS.includes(trimmed)) {
        throw new Error(`Unknown icon "${trimmed}". Use: ${VALID_ICONS.join(", ")}`)
      }
      return trimmed
    },
    serialize: (value: string | null) => String(value ?? ""),
    options: [
      { value: "", label: "(none)" },
      { value: "lightbulb", label: "Lightbulb" },
      { value: "info", label: "Info" },
      { value: "warning", label: "Warning" },
      { value: "important", label: "Important" },
    ],
    visible: isCustom,
  },
  {
    name: "width",
    label: "Width",
    default: null,
    parse: normalizeBlockquoteWidth,
    serialize: (value: string | null) => String(value ?? ""),
    visible: isCustom,
  },
  {
    name: "align",
    label: "Align",
    default: null,
    parse: (raw: string) => {
      const trimmed = raw.trim().toLowerCase()
      if (!trimmed) return null
      if (!VALID_ALIGNS.includes(trimmed)) {
        throw new Error(`Invalid alignment "${trimmed}". Use: ${VALID_ALIGNS.join(", ")}`)
      }
      return trimmed
    },
    serialize: (value: string | null) => String(value ?? ""),
    options: [
      { value: "", label: "(none)" },
      { value: "left", label: "Left" },
      { value: "center", label: "Center" },
      { value: "right", label: "Right" },
    ],
    visible: isCustom,
  },
  {
    name: "image-width",
    label: "Image width",
    default: null,
    parse: normalizeBlockquoteWidth,
    serialize: (value: string | null) => String(value ?? ""),
  },
  {
    name: "image-bg",
    label: "Image bg (dark mode)",
    default: null,
    parse: (raw: string) => {
      const v = String(raw ?? "")
        .trim()
        .toLowerCase()
      if (!v || v === "auto") return null
      if (v === "light" || v === "invert" || v === "none") return v
      throw new Error(`Invalid image-bg "${raw}". Expected "auto", "light", "invert", or "none".`)
    },
    serialize: (value: string | null) => String(value ?? ""),
    options: [
      { value: "", label: "Auto (per-image or detect)" },
      { value: "invert", label: "Invert — flip all images" },
      { value: "light", label: "Light — frame all in cream" },
      { value: "none", label: "None — render all as-is" },
    ],
  },
  {
    name: "wrap",
    label: "Wrap",
    default: null,
    parse: (raw: string) => {
      const trimmed = raw.trim().toLowerCase()
      if (!trimmed) return null
      if (!VALID_WRAPS.includes(trimmed)) {
        throw new Error(`Invalid wrap "${trimmed}". Use: ${VALID_WRAPS.join(", ")}`)
      }
      return trimmed
    },
    serialize: (value: string | null) => String(value ?? ""),
    options: [
      { value: "", label: "(none)" },
      { value: "left", label: "Left" },
      { value: "right", label: "Right" },
    ],
  },
]

const blockquoteStyles = `
.ProseMirror blockquote {
  border-left: 4px solid var(--gw-color-border);
  margin: 0.5em 0;
  padding: 0.5em 1em;
  color: var(--gw-color-text);
}

.ProseMirror blockquote.gowiki-bq-tip::before,
.ProseMirror blockquote.gowiki-bq-note::before,
.ProseMirror blockquote.gowiki-bq-important::before,
.ProseMirror blockquote.gowiki-bq-warning::before {
  display: block;
  font-weight: 600;
  font-size: 0.85em;
  margin-bottom: 0.3em;
  padding-left: 1.5em;
  background-size: 1.1em 1.1em;
  background-repeat: no-repeat;
  background-position: left center;
}

.ProseMirror blockquote.gowiki-bq-tip {
  border-left-color: #10b981;
  background: #ecfdf5;
}
.ProseMirror blockquote.gowiki-bq-tip::before {
  content: 'Tip';
  color: #059669;
  background-image: url(/icons/lightbulb.svg);
}

.ProseMirror blockquote.gowiki-bq-note {
  border-left-color: #3b82f6;
  background: #eff6ff;
}
.ProseMirror blockquote.gowiki-bq-note::before {
  content: 'Note';
  color: #2563eb;
  background-image: url(/icons/info.svg);
}

.ProseMirror blockquote.gowiki-bq-important {
  border-left-color: #f59e0b;
  background: #fffbeb;
}
.ProseMirror blockquote.gowiki-bq-important::before {
  content: 'Important';
  color: #d97706;
  background-image: url(/icons/important.svg);
}

.ProseMirror blockquote.gowiki-bq-warning {
  border-left-color: #ef4444;
  background: #fef2f2;
}
.ProseMirror blockquote.gowiki-bq-warning::before {
  content: 'Warning';
  color: #dc2626;
  background-image: url(/icons/warning.svg);
}

/* Custom class */
.ProseMirror blockquote.gowiki-bq-custom {
  background: var(--gw-color-surface);
}

/* Dark-mode admonition palette — keep the semantic hue, darken the tint
   so the banner reads well against a dark page without blasting the eye. */
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-tip {
  background: #18302a;
  border-left-color: #34d399;
}
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-tip::before {
  color: #6ee7b7;
}
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-note {
  background: #182438;
  border-left-color: #60a5fa;
}
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-note::before {
  color: #93c5fd;
}
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-important {
  background: #33270d;
  border-left-color: #fbbf24;
}
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-important::before {
  color: #fcd34d;
}
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-warning {
  background: #331514;
  border-left-color: #f87171;
}
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-warning::before {
  color: #fca5a5;
}
html[data-theme="dark"] .ProseMirror blockquote.gowiki-bq-custom {
  background: var(--gw-color-surface);
}

.ProseMirror blockquote.gowiki-bq-custom.gowiki-bq-icon-lightbulb::before,
.ProseMirror blockquote.gowiki-bq-custom.gowiki-bq-icon-info::before,
.ProseMirror blockquote.gowiki-bq-custom.gowiki-bq-icon-warning::before,
.ProseMirror blockquote.gowiki-bq-custom.gowiki-bq-icon-important::before {
  content: '';
  display: block;
  width: 1.2em;
  height: 1.2em;
  margin-bottom: 0.3em;
  background-size: contain;
  background-repeat: no-repeat;
}

.ProseMirror blockquote.gowiki-bq-custom.gowiki-bq-icon-lightbulb::before {
  background-image: url(/icons/lightbulb.svg);
}
.ProseMirror blockquote.gowiki-bq-custom.gowiki-bq-icon-info::before {
  background-image: url(/icons/info.svg);
}
.ProseMirror blockquote.gowiki-bq-custom.gowiki-bq-icon-warning::before {
  background-image: url(/icons/warning.svg);
}
.ProseMirror blockquote.gowiki-bq-custom.gowiki-bq-icon-important::before {
  background-image: url(/icons/important.svg);
}

/* wrap: float blockquotes for column layouts */
.ProseMirror blockquote.gowiki-bq-wrap-left {
  float: left;
  margin-right: 1em;
  margin-bottom: 0.5em;
}

.ProseMirror blockquote.gowiki-bq-wrap-right {
  float: right;
  margin-left: 1em;
  margin-bottom: 0.5em;
}

/* An empty paragraph after a wrapped blockquote ends the wrap. */
.ProseMirror blockquote.gowiki-bq-wrap-left ~ .gowiki-clear,
.ProseMirror blockquote.gowiki-bq-wrap-right ~ .gowiki-clear {
  clear: both;
}

/* clearfix: clear floats after a sequence of wrapped blockquotes */
.ProseMirror blockquote.gowiki-bq-wrap-left + :not(blockquote.gowiki-bq-wrap-left):not(blockquote.gowiki-bq-wrap-right),
.ProseMirror blockquote.gowiki-bq-wrap-right + :not(blockquote.gowiki-bq-wrap-left):not(blockquote.gowiki-bq-wrap-right) {
  clear: both;
}

/* image-width: a percentage is a share of --gw-bq-pct-base (the blockquote
   width at the reference page width, see style.css), capped at the
   blockquote, so the images follow browser zoom like the text. */
.ProseMirror blockquote.gowiki-bq-img-width .gowiki-image-wrapper {
  width: var(--gowiki-bq-img-width) !important;
  max-width: 100% !important;
  display: inline-block;
}

.ProseMirror blockquote.gowiki-bq-img-width .gowiki-image-wrapper img {
  width: 100% !important;
  height: auto !important;
}
`

// A percentage image-width is a share of --gw-bq-pct-base, which is a length
// in CSS px in the page column and therefore scales with browser zoom.
// Other values (px, em) pass through unchanged.
function bqImageWidth(value: string): string {
  const m = /^(\d+(?:\.\d+)?)%$/.exec(value.trim())
  if (!m) return value
  return `calc(var(--gw-bq-pct-base, 100%) * ${Number(m[1]) / 100})`
}

export const blockquotePlugin: WikiPlugin = {
  register(reg) {
    // Extend blockquote schema node with class + custom attrs
    reg.extendSchemaNode("blockquote", (spec) => ({
      ...spec,
      attrs: {
        ...(spec.attrs ?? {}),
        class: { default: null },
        color: { default: null },
        icon: { default: null },
        width: { default: null },
        align: { default: null },
        "image-width": { default: null },
        "image-bg": { default: null },
        wrap: { default: null },
      },
      toDOM(node: any) {
        const cls = node.attrs.class
        const domAttrs: Record<string, string> = {}
        const styles: string[] = []
        const classes: string[] = []

        if (cls === "custom") {
          classes.push("gowiki-bq-custom")
          if (node.attrs.icon) classes.push(`gowiki-bq-icon-${node.attrs.icon}`)
          if (node.attrs.color) {
            styles.push(`border-left-color: ${node.attrs.color}`)
            styles.push(`background: color-mix(in srgb, ${node.attrs.color} 10%, transparent)`)
          }
          if (node.attrs.width) styles.push(`width: ${node.attrs.width}`)
          if (node.attrs.align) styles.push(`text-align: ${node.attrs.align}`)
        } else if (cls) {
          classes.push(`gowiki-bq-${cls}`)
        }

        // image-width applies to any blockquote (% is relative to blockquote width).
        const imgWidth = node.attrs["image-width"]
        if (imgWidth) {
          classes.push("gowiki-bq-img-width")
          domAttrs["data-image-width"] = imgWidth
          styles.push(`--gowiki-bq-img-width: ${bqImageWidth(imgWidth)}`)
        }

        // image-bg cascades to every <img> inside the blockquote (dark mode
        // CSS picks up blockquote[data-image-bg="..."]).
        const imgBg = node.attrs["image-bg"]
        if (imgBg) {
          domAttrs["data-image-bg"] = imgBg
        }

        // wrap: float the blockquote left or right (inline style ensures it works
        // outside .ProseMirror context, e.g. in slide presentations).
        const wrap = node.attrs.wrap
        if (wrap) {
          classes.push(`gowiki-bq-wrap-${wrap}`)
          styles.push(`float: ${wrap}`)
          if (wrap === "left") styles.push("margin-right: 1em")
          if (wrap === "right") styles.push("margin-left: 1em")
        }

        if (classes.length > 0) domAttrs.class = classes.join(" ")
        if (styles.length > 0) domAttrs.style = styles.join("; ") + ";"

        return ["blockquote", domAttrs, 0]
      },
      parseDOM: [
        {
          tag: "blockquote",
          getAttrs(dom: HTMLElement) {
            const clsList = dom.className || ""
            const result: Record<string, any> = {}

            if (clsList.includes("gowiki-bq-custom")) {
              result.class = "custom"
              const iconMatch = clsList.match(/gowiki-bq-icon-(\S+)/)
              if (iconMatch) result.icon = iconMatch[1]
              const style = dom.style
              if (style.borderLeftColor) result.color = style.borderLeftColor
              if (style.width) result.width = style.width
              if (style.textAlign) result.align = style.textAlign
            } else {
              const match = clsList.match(/gowiki-bq-(\w+)/)
              if (match && match[1] !== "img" && match[1] !== "wrap") result.class = match[1]
            }

            // wrap from class
            const wrapMatch = clsList.match(/gowiki-bq-wrap-(left|right)/)
            if (wrapMatch) result.wrap = wrapMatch[1]

            // image-width from CSS variable
            if (clsList.includes("gowiki-bq-img-width")) {
              const imgWidth =
                dom.getAttribute("data-image-width") ?? dom.style.getPropertyValue("--gowiki-bq-img-width").trim()
              if (imgWidth) {
                result["image-width"] = imgWidth
              }
            }

            // image-bg from data attribute
            const imgBg = dom.getAttribute("data-image-bg")
            if (imgBg) {
              result["image-bg"] = imgBg
            }

            return result
          },
        },
      ],
    }))

    // Register directive for blockquote properties (class + custom attrs)
    reg.registerDirective("blockquote", {
      nodeType: "blockquote",
      appliesTo: ["blockquote_open"],
      properties: blockquoteProperties,
    })

    // Pre-process blockquote content: convert extra blank > lines into trailing
    // \n markers on the preceding content line, preserving visual spacing.
    // For non-nested lines (> content), 1 blank = normal, 2+ = extra.
    // For nested lines (> > content), 2 blanks = normal (1 closes inner + 1 separates), 3+ = extra.
    reg.registerMarkdownItPlugin((md: any) => {
      const originalParse = md.parse.bind(md)
      md.parse = (src: string, env: any) => {
        const lines = src.split("\n")
        let i = 0
        while (i < lines.length) {
          if (/^>\s*.+/.test(lines[i])) {
            // Count consecutive blank > lines after it
            let blanks = 0
            let j = i + 1
            while (j < lines.length && /^>\s*$/.test(lines[j])) {
              blanks++
              j++
            }

            // 1 blank is the normal separator. Extra blanks = extra spacing.
            // Replace extra blanks with "> \n" lines — these become paragraphs
            // containing just a hard break, acting as visual spacers.
            if (blanks > 1) {
              const extras = Math.min(blanks - 1, 2)
              for (let e = 0; e < extras; e++) {
                lines[i + 2 + e] = "> \\n"
              }
              // Remove any remaining extra blanks beyond what we converted
              if (blanks - 1 > extras) {
                lines.splice(i + 2 + extras, blanks - 1 - extras)
              }
            }
          }
          i++
        }
        return originalParse(lines.join("\n"), env)
      }
    })

    // Markdown → PM
    reg.registerNode("blockquote_open", {
      open(ctx) {
        const dirAttrs = ctx.token?.meta?.directives?.blockquote ?? null
        ctx.open(ctx.schema.nodes.blockquote.create(dirAttrs))
      },
    })

    reg.registerNode("blockquote_close", {
      close(ctx) {
        ctx.close()
      },
    })

    // PM → Markdown
    reg.registerPMNode("blockquote", {
      print(node, ctx, recurse) {
        let out = ""

        // Serialize directive with all non-default properties
        const parts: string[] = []
        for (const prop of blockquoteProperties) {
          const val = node.attrs[prop.name] ?? null
          const def = prop.default ?? null
          if (val !== def) {
            const rendered = prop.serialize ? prop.serialize(val) : String(val)
            parts.push(`${prop.name}=${rendered}`)
          }
        }
        if (parts.length > 0) {
          out += `{blockquote ${parts.join(" ")}}\n`
        }

        node.content.forEach((child, _offset, index) => {
          const rendered = recurse(child).trimEnd()
          // A paragraph containing only \n (spacer) should become a blank > line.
          if (rendered === "\\n") {
            out += ">\n"
            return
          }
          const lines = rendered.split("\n")
          for (const line of lines) {
            if (line.length > 0) {
              out += "> " + line + "\n"
            }
          }
          // Separate block children with blank blockquote line
          if (index < node.content.childCount - 1) {
            out += ">\n"
          }
        })
        return out + "\n"
      },
    })

    // Styles
    reg.registerStyle("blockquote", blockquoteStyles)
  },
}
