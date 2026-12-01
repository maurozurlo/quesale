import type {Category} from "@/lib/strapi";

import {CategoryColors} from "@/constants/user";

import Pill from "./Pill";
import "./PillContainer.scss";

export default function PillContainer({categories}: {categories: Category[] | null | undefined}) {
  return (
    <div className="pill-container">
      {categories?.map((category) => (
        <Pill key={category.id} color={CategoryColors[category.id]} label={category.name} />
      ))}
    </div>
  );
}
