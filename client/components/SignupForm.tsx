"use client";

import {useState} from "react";

import {USER_CATEGORIES, USER_GENDER} from "@/constants/user";
import {empty, numberHigherThan, oneOptionSelected, validate} from "@/lib/validators";

import FieldErrors from "./FieldErrors";
import ImageUploading from "./ImageUploading";
import UserLinksEditor, {type UserLink} from "./UserLinksEditor";

type Errors = {name: string[]; age: string[]; categories: string[]};

const NO_ERRORS: Errors = {name: [], age: [], categories: []};

/**
 * "Completa tu perfil" form. Not connected to Strapi yet: on a valid submit it
 * only logs the profile, like the Astro site did.
 */
export default function SignupForm() {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<string>(USER_GENDER[0].key);
  const [categories, setCategories] = useState<string[]>([]);
  const [links, setLinks] = useState<UserLink[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>(NO_ERRORS);

  const toggleCategory = (key: string) =>
    setCategories((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
    );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: Errors = {
      name: validate(name, [empty]),
      age: validate(age, [empty, numberHigherThan(18)]),
      categories: validate(categories, [oneOptionSelected]),
    };

    setErrors(nextErrors);
    if (Object.values(nextErrors).some((list) => list.length)) return;

    // TODO: send to Strapi once real auth exists.
    console.log({name, age: Number(age), gender, avatarUrl, links, categories});
  };

  return (
    <form noValidate onSubmit={handleSubmit}>
      <div className="columns">
        <div className="column signup-image-container">
          <ImageUploading onUploaded={setAvatarUrl} />
        </div>

        <div className="form-container columns">
          <div className="column">
            <div className="form-group">
              <label htmlFor="name">Nombre</label>
              <input
                id="name"
                name="name"
                placeholder="Tu nombre"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <FieldErrors errors={errors.name} />

              <label htmlFor="age">Edad</label>
              <input
                id="age"
                min={18}
                name="age"
                placeholder="Tu edad"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
              <FieldErrors errors={errors.age} />

              <label htmlFor="gender">Genero</label>
              <select
                id="gender"
                name="gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
              >
                {USER_GENDER.map(({key, label}) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>

              <label>Categorias</label>
              <small>Elegí las que más representan tu perfil:</small>
              <div className="categories-container">
                {USER_CATEGORIES.map(({key, label}) => (
                  <label key={key} className="checkbox">
                    <input
                      checked={categories.includes(key)}
                      name={key}
                      type="checkbox"
                      onChange={() => toggleCategory(key)}
                    />{" "}
                    {label}
                  </label>
                ))}
              </div>
              <FieldErrors errors={errors.categories} />
            </div>
          </div>
          <div className="column">
            <UserLinksEditor links={links} onChange={setLinks} />
          </div>
        </div>
      </div>

      <div className="signup-footer mt-4">
        <span />
        <button className="primary-button" type="submit">
          Guardar
        </button>
      </div>
    </form>
  );
}
