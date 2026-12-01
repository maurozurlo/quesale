import classNames from "classnames";

import "./Pill.scss";

export default function Pill({label, color}: {label: string; color?: string}) {
  return <span className={classNames("pill", color)}>{label}</span>;
}
