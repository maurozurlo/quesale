import Link from "next/link";
import classNames from "classnames";

import "./Pill.scss";

type Props = {
  label: string;
  color?: string;
  /** Makes the pill a link (e.g. to the events in that category). */
  href?: string;
  isActive?: boolean;
};

export default function Pill({label, color, href, isActive = false}: Props) {
  const className = classNames("pill", color, {"is-active": isActive});

  if (!href) return <span className={className}>{label}</span>;

  return (
    <Link aria-current={isActive ? "true" : undefined} className={className} href={href}>
      {label}
    </Link>
  );
}
