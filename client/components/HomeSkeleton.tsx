import "./Card.scss";
import "./HomeSkeleton.scss";
import "./PillContainer.scss";
import "./ResponsiveGrid.scss";

const PILL_WIDTHS = [56, 92, 118, 84, 70, 104, 88, 64, 96, 76];
const CARDS = 8;

/**
 * What the home page shows while Strapi answers: the category row and a grid of cards,
 * built from the same classes as the real ones so nothing moves when they arrive.
 */
export default function HomeSkeleton({withSummary = false}: {withSummary?: boolean}) {
  return (
    <div aria-busy="true">
      <p className="is-sr-only" role="status">
        Cargando eventos…
      </p>

      <div aria-hidden="true" className="pill-container category-filter">
        {PILL_WIDTHS.map((width, index) => (
          <span key={index} className="skeleton is-pill" style={{width}} />
        ))}
      </div>

      {withSummary && (
        <span aria-hidden="true" className="skeleton is-line search-summary" style={{width: 260}} />
      )}

      <ul aria-hidden="true" className="image-gallery mt-4">
        {Array.from({length: CARDS}, (_, index) => (
          <li key={index} className="card">
            <span className="skeleton poster-frame" />
            <span className="skeleton is-line" style={{width: "45%"}} />
            <span className="skeleton is-title" style={{width: "75%"}} />
            <span className="skeleton is-line" style={{width: "55%"}} />
            <span className="skeleton-pills">
              <span className="skeleton is-pill" style={{width: 72}} />
              <span className="skeleton is-pill" style={{width: 96}} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
