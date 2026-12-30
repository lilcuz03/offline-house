import { Suspense } from "react";
// import Hero from "../components/home/hero";
import CategoryShowcase from "../components/home/categoryshowcase";
import BestSellersLive from "@/components/home/BestSellersLive";
import Manifesto from "@/components/home/manifasto";
import DealsLive from "@/components/home/DealsLive";
import Newsletter from "@/components/home/newsletter";
import BrandedPrinting from "@/components/home/BrandedPrinting";
import ServiceQuality from "@/components/home/ServiceQuality";
import Hero from "../components/home/HeroShop";

export default function Home() {
  return (
    <>
      <Hero />
      <CategoryShowcase />
      <Suspense
        fallback={
          <div
            className="min-h-[32rem]"
            aria-hidden="true"
          />
        }
      >
        <BestSellersLive />
      </Suspense>
      <Manifesto />
      <Suspense fallback={null}>
        <DealsLive />
      </Suspense>
      <BrandedPrinting />
      {/* <Reviews /> */}
      <Suspense fallback={null}>
        <ServiceQuality />
      </Suspense>
      <Newsletter />
      {/* Next sections go here */}
    </>
  );
}
