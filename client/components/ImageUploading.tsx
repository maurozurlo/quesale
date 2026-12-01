"use client";

import {useEffect, useRef, useState} from "react";

import {DEFAULT_AVATAR} from "@/constants/user";
import {STRAPI_URL} from "@/lib/strapi";

import "./ImageUploading.scss";

type Props = {
  /** Called with the uploaded file's URL, or null when the upload fails. */
  onUploaded: (url: string | null) => void;
};

/**
 * Avatar picker that uploads straight to Strapi's `/api/upload` with a progress bar.
 * Relies on the Public role having upload permission (no auth yet).
 */
export default function ImageUploading({onUploaded}: Props) {
  const [preview, setPreview] = useState<string>(DEFAULT_AVATAR);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Release object URLs created for previews.
  useEffect(() => {
    return () => {
      if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const reset = (message: string) => {
    setPreview(DEFAULT_AVATAR);
    setProgress(0);
    setError(message);
    if (inputRef.current) inputRef.current.value = "";
    onUploaded(null);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError(null);
    setPreview(URL.createObjectURL(file));

    const formData = new FormData();

    formData.append("files", file); // field name expected by Strapi

    const xhr = new XMLHttpRequest();

    xhr.open("POST", `${STRAPI_URL}/api/upload`, true);

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable) {
        setProgress((progressEvent.loaded / progressEvent.total) * 100);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const [uploaded] = JSON.parse(xhr.responseText) as {url: string}[];

        setProgress(0);
        onUploaded(uploaded?.url ?? null);
      } else {
        reset("No se pudo subir la imagen");
      }
    };

    xhr.onerror = () => reset("No se pudo subir la imagen");

    xhr.send(formData);
  };

  return (
    <>
      <img alt="" className="avatar" src={preview} />
      <input
        ref={inputRef}
        accept="image/*"
        id="imageInput"
        style={{display: "none"}}
        type="file"
        onChange={handleChange}
      />
      <label className="outline-button" htmlFor="imageInput">
        Seleccionar Imagen
      </label>
      <div className="progress-bar mt-2">
        <div className="progress-bar-fill" style={{width: `${progress}%`}} />
      </div>
      {error && <small className="has-text-danger">{error}</small>}
    </>
  );
}
