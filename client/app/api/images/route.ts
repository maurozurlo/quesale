import {auth} from "@clerk/nextjs/server";

import {uploadFile} from "@/lib/strapi-server";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Upload an image (an avatar or an event poster) to Strapi on behalf of the signed-in user.
 * The browser can't call Strapi's upload directly (it's not public, and the API token
 * stays on the server), so it posts here and gets back the file id to save with the
 * profile or the event.
 */
export async function POST(request: Request) {
  const {userId} = await auth();

  if (!userId) return Response.json({error: "No autorizado"}, {status: 401});

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");

  if (!(file instanceof File)) {
    return Response.json({error: "Falta la imagen"}, {status: 400});
  }
  if (!file.type.startsWith("image/")) {
    return Response.json({error: "El archivo tiene que ser una imagen"}, {status: 400});
  }
  if (file.size > MAX_BYTES) {
    return Response.json({error: "La imagen no puede pesar más de 5 MB"}, {status: 400});
  }

  try {
    return Response.json(await uploadFile(file));
  } catch (error) {
    console.error("Image upload failed", error);

    return Response.json({error: "No se pudo subir la imagen"}, {status: 502});
  }
}
