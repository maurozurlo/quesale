import ResponsiveGrid from "@/components/ResponsiveGrid";
import {getEvents} from "@/lib/strapi";

export default async function HomePage() {
  const events = await getEvents();

  return <ResponsiveGrid events={events} />;
}
