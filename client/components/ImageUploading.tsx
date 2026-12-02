"use client";

import {useEffect, useId, useRef, useState} from "react";
import classNames from "classnames";

import {DEFAULT_AVATAR} from "@/constants/user";

import "./ImageUploading.scss";

type UploadedFile = {id: number; url: string};

type Props = {
  /** Current image URL, shown until a new image is picked. */
  initialUrl?: string | null;
  /** Called after a successful upload with the new Strapi file, or null when removed. */
  onUploaded: (file: UploadedFile | null) => void;
  /** A round avatar (default) or a rectangular event poster, which can also be removed. */
  variant?: "avatar" | "poster";
};

/**
 * Image picker. Uploads through the Next.js `/api/images` route (which holds the Strapi
 * token) with a progress bar. On failure the previous image is kept.
 */
export default function ImageUploading({initialUrl, onUploaded, variant = "avatar"}: Props) {
  const isPoster = variant === "poster";
  const savedUrl = initialUrl ?? (isPoster ? null : DEFAULT_AVATAR);
  const [preview, setPreview] = useState<string | null>(savedUrl);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  // Release object URLs created for previews.
  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const fail = (message: string) => {
    setPreview(savedUrl);
    setProgress(0);
    setIsUploading(false);
    setError(message);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError(null);
    setPreview(URL.createObjectURL(file));
    setIsUploading(true);

    const formData = new FormData();

    formData.append("file", file);

    const xhr = new XMLHttpRequest();

    xhr.open("POST", "/api/images", true);

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable) {
        setProgress((progressEvent.loaded / progressEvent.total) * 100);
      }
    };

    xhr.onload = () => {
      let body: (Partial<UploadedFile> & {error?: string}) | null = null;

      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // non-JSON error page
      }

      if (xhr.status >= 200 && xhr.status < 300 && body?.id && body.url) {
        setProgress(0);
        setIsUploading(false);
        onUploaded({id: body.id, url: body.url});
      } else {
        fail(body?.error ?? "No se pudo subir la imagen");
      }
    };

    xhr.onerror = () => fail("No se pudo subir la imagen");

    xhr.send(formData);
  };

  const remove = () => {
    setPreview(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
    onUploaded(null);
  };

  return (
    <>
      {preview ? (
        <img alt="" className={isPoster ? "poster-preview" : "avatar"} src={preview} />
      ) : (
        <div className="poster-preview is-empty">Sin afiche</div>
      )}
      <input
        ref={inputRef}
        accept="image/*"
        disabled={isUploading}
        id={inputId}
        style={{display: "none"}}
        type="file"
        onChange={handleChange}
      />
      <div className={classNames("is-flex is-flex-gap-2", {"mt-3": isPoster})}>
        <label className="outline-button" htmlFor={inputId}>
          {isUploading ? "Subiendo…" : isPoster ? "Elegir afiche" : "Seleccionar Imagen"}
        </label>
        {isPoster && preview && !isUploading && (
          <button className="outline-button" type="button" onClick={remove}>
            Quitar
          </button>
        )}
      </div>
      <div className="progress-bar mt-2">
        <div className="progress-bar-fill" style={{width: `${progress}%`}} />
      </div>
      {error && <small className="has-text-danger">{error}</small>}
    </>
  );
}
