"use client";

import {useState} from "react";

import {USER_MAX_LINKS} from "@/constants/user";
import {empty, url, validate} from "@/lib/validators";

import FieldErrors from "./FieldErrors";

export type UserLink = {name: string; url: string};

type Props = {
  links: UserLink[];
  onChange: (links: UserLink[]) => void;
};

const withProtocol = (value: string) =>
  value.startsWith("http://") || value.startsWith("https://") ? value : `https://${value}`;

export default function UserLinksEditor({links, onChange}: Props) {
  const [name, setName] = useState("");
  const [src, setSrc] = useState("");
  const [errors, setErrors] = useState<{name: string[]; src: string[]}>({name: [], src: []});
  const isFull = links.length >= USER_MAX_LINKS;

  const addLink = () => {
    if (isFull) return;

    const nextErrors = {name: validate(name, [empty]), src: validate(src, [empty, url])};

    setErrors(nextErrors);
    if (nextErrors.name.length || nextErrors.src.length) return;

    const linkUrl = withProtocol(src.trim());

    if (links.some((link) => link.url === linkUrl)) return;

    onChange([...links, {name: name.trim(), url: linkUrl}]);
    setName("");
    setSrc("");
  };

  const removeLink = (linkUrl: string) => onChange(links.filter((link) => link.url !== linkUrl));

  return (
    <div className="form-group">
      <label htmlFor="link-name">Links</label>
      <small>Podes agregar hasta {USER_MAX_LINKS} links de tus redes sociales o proyectos</small>

      <div className="list">
        {links.map((link) => (
          <div key={link.url} className="list-item">
            <div className="list-item-content">
              <div className="list-item-title">{link.name}</div>
              <div className="list-item-description is-flex is-justify-content-space-between">
                <a href={link.url} rel="noopener noreferrer" target="_blank">
                  {link.url}
                </a>
                <button
                  aria-label={`Quitar ${link.name}`}
                  className="outline-button add-small"
                  type="button"
                  onClick={() => removeLink(link.url)}
                >
                  &times;
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="is-flex">
        <div className="is-halfwidth">
          <input
            id="link-name"
            placeholder="Nombre del link"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <FieldErrors errors={errors.name} />
        </div>
        <div className="is-halfwidth">
          <input
            className="ml-2"
            placeholder="La url del link"
            type="text"
            value={src}
            onChange={(e) => setSrc(e.target.value)}
          />
          <FieldErrors errors={errors.src} />
        </div>
      </div>
      <button className="primary-button" disabled={isFull} type="button" onClick={addLink}>
        Agregar
      </button>
    </div>
  );
}
