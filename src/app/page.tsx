import { HeroExperience } from "@/components/marketing/hero-experience";
import { HomepageSections } from "@/components/marketing/homepage-sections";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#050608] text-white">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-md border border-[#4FD1FF]/40 bg-[#0F131C] px-4 py-3 text-sm font-medium text-white shadow-lg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to main content
      </a>
      <MarketingNav />
      <main id="main-content" tabIndex={-1} className="outline-none">
        <HeroExperience />
        <HomepageSections />
      </main>
      <MarketingFooter />
    </div>
  );
}
