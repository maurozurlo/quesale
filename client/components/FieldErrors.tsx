/** Validation messages under a field, styled like the Astro site's injected <small> tags. */
export default function FieldErrors({errors}: {errors: string[]}) {
  return errors.map((error) => (
    <small key={error} className="has-text-danger is-block">
      - {error}
    </small>
  ));
}
