"use client";

import {useEffect, useRef, useState} from "react";

import {DEFAULT_AVATAR} from "@/constants/user";

import "./ImageUploading.scss";

type UploadedFile = {id: number; url: string};

type Props = {
  /** Current avatar URL, shown until a new image is picked. */
  initialUrl?: string | null;
  /** Called after a successful upload with the new Strapi file. */
  onUploaded: (file: UploadedFile) => void;
};

/**
 * Avatar picker. Uploads through the Next.js `/api/avatar` route (which holds the Strapi
 * token) with a progress bar. On failure the previous avatar is kept.
 */
export default function ImageUploading({initialUrl, onUploaded}: Props) {
  const savedUrl = initialUrl ?? DEFAULT_AVATAR;
  const [preview, setPreview] = useState<string>(savedUrl);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Release object URLs created for previews.
  useEffect(() => {
    return () => {
      if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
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

    xhr.open("POST", "/api/avatar", true);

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

  return (
    <>
      <img alt="" className="avatar" src={preview} />
      <input
        ref={inputRef}
        accept="image/*"
        disabled={isUploading}
        id="imageInput"
        style={{display: "none"}}
        type="file"
        onChange={handleChange}
      />
      <label className="outline-button" htmlFor="imageInput">
        {isUploading ? "Subiendo…" : "Seleccionar Imagen"}
      </label>
      <div className="progress-bar mt-2">
        <div className="progress-bar-fill" style={{width: `${progress}%`}} />
      </div>
      {error && <small className="has-text-danger">{error}</small>}
    </>
  );
}
