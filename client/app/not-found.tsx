import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container is-primary-background has-text-centered">
      <h1 className="is-size-3 has-text-weight-semibold">No encontramos lo que buscabas</h1>
      <p className="my-4">Puede que el evento o el perfil ya no exista.</p>
      <Link className="primary-button" href="/">
        Ver todos los eventos
      </Link>
    </div>
  );
}
