export const USER_GENDER = [
  {key: "M", label: "Masculino"},
  {key: "F", label: "Femenino"},
  {key: "NB", label: "No binarie"},
  {key: "NS", label: "Prefiero no decir"},
] as const;

export const USER_CATEGORIES = [
  {key: "AP", label: "Arte Plastico"},
  {key: "AA", label: "Arte Audiovisual"},
  {key: "AD", label: "Arte Digital"},
  {key: "FG", label: "Fotografia"},
  {key: "TT", label: "Teatro"},
  {key: "DZ", label: "Danza"},
  {key: "MU", label: "Musica"},
  {key: "IL", label: "Instalacion"},
  {key: "PO", label: "Poesia"},
  {key: "VR", label: "VR"},
  {key: "3D", label: "3D/Videojuegos"},
  {key: "OR", label: "Organizacion de eventos"},
] as const;

export const USER_MAX_LINKS = 5;

export const DEFAULT_AVATAR = "/img_avatar2.png";

/** Pill colour per Strapi category id. */
export const CategoryColors: Record<number, string> = {
  1: "magenta",
  2: "red",
  3: "blue",
  4: "lime",
  5: "volcano",
  6: "orange",
  7: "green",
  8: "cyan",
  9: "purple",
  10: "yellow",
  11: "pink",
  12: "teal",
  13: "brown",
};
