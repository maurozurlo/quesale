import type {Link} from "@/lib/strapi";

export default function UserLinksViewer({links}: {links: Pick<Link, "name" | "url">[]}) {
  return (
    <div className="list">
      {links.map((link) => (
        <div key={`${link.name}-${link.url}`} className="list-item">
          <div className="list-item-content">
            <div className="list-item-title">{link.name}</div>
            <div className="list-item-description is-flex is-justify-content-space-between">
              <a href={link.url} rel="noopener noreferrer" target="_blank">
                {link.url}
              </a>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
