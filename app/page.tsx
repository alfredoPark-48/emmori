import { AcademicSection } from "@/components/AcademicSection";
import { Announcement } from "@/components/Announcement";
import { CartDrawer } from "@/components/CartDrawer";
import { Hero } from "@/components/Hero";
import { InfoSection } from "@/components/InfoSection";
import { MenuSection } from "@/components/MenuSection";
import { ModalHost } from "@/components/ModalHost";
import { Overlay } from "@/components/Overlay";
import { QuoteBand } from "@/components/QuoteBand";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { Ticker } from "@/components/Ticker";
import { Toast } from "@/components/Toast";

export default function Home() {
  return (
    <>
      <Announcement />
      <SiteHeader />
      <main>
        <Hero />
        <Ticker />
        <MenuSection />
        <QuoteBand />
        <InfoSection />
        <AcademicSection />
      </main>
      <SiteFooter />
      <Overlay />
      <CartDrawer />
      <ModalHost />
      <Toast />
    </>
  );
}
