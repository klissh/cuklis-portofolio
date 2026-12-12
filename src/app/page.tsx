import HomeClient from "@/components/HomeClient";
import { getPortfolioData } from "@/lib/portfolioData";

export const revalidate = 60;

export default async function Home() {
  const data = await getPortfolioData();
  return <HomeClient {...data} />;
}
