import { Suspense } from "react";
import HeroSlides from "@/components/home/HeroSlides";
import BestSellersLive from "@/components/home/BestSellersLive";
import Manifesto from "@/components/home/manifasto";
import DealsLive from "@/components/home/DealsLive";
import BrandedPrinting from "@/components/home/BrandedPrinting";
import ServiceQuality from "@/components/home/ServiceQuality";
import Newsletter from "@/components/home/newsletter";

export default function Home() {
  return (
    <>
      <HeroSlides />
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
      <Suspense fallback={null}>
        <ServiceQuality />
      </Suspense>
      <Newsletter />
    </>
  );
}
