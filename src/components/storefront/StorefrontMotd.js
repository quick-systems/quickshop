import { MOTD_TONES, hasMotdContent, parseMotdMarkup, safeMotdUrl } from "@/lib/motd";

const LINK_REL = "noopener noreferrer nofollow ugc";

const text = (value) => (typeof value === "string" ? value : "");

function renderNodes(nodes, prefix) {
  return nodes.map((node, index) => {
    const key = `${prefix}-${index}`;
    if (node.type === "text") return node.value;
    if (node.type === "br") return <br key={key} />;
    if (node.type === "strong") return <strong key={key}>{renderNodes(node.children, key)}</strong>;
    if (node.type === "em") return <em key={key}>{renderNodes(node.children, key)}</em>;
    if (node.type === "link") {
      return (
        <a key={key} href={node.href} target="_blank" rel={LINK_REL}>
          {node.label}
        </a>
      );
    }
    return null;
  });
}

export default function StorefrontMotd({ motd }) {
  if (!hasMotdContent(motd)) return null;

  const title = text(motd.title).trim();
  const body = text(motd.body).trim();
  const notice = text(motd.notice).trim();
  const highlight = text(motd.highlight?.text).trim();
  const tone = MOTD_TONES.includes(motd.highlight?.tone) ? motd.highlight.tone : "info";
  const links = (Array.isArray(motd.links) ? motd.links : [])
    .map((link) => ({ label: text(link?.label).trim(), href: safeMotdUrl(link?.url) }))
    .filter((link) => link.label && link.href);

  return (
    <div className="qs-motd">
      {highlight ? (
        <p className="qs-motd-highlight" data-tone={tone}>
          {highlight}
        </p>
      ) : null}
      {title ? <h2 className="qs-motd-title">{title}</h2> : null}
      {body ? <p className="qs-motd-body">{renderNodes(parseMotdMarkup(body), "body")}</p> : null}
      {notice ? <p className="qs-motd-notice">{renderNodes(parseMotdMarkup(notice), "notice")}</p> : null}
      {links.length > 0 ? (
        <div className="qs-motd-links">
          {links.map((link, index) => (
            <a key={index} className="qs-motd-link" href={link.href} target="_blank" rel={LINK_REL}>
              {link.label}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}
