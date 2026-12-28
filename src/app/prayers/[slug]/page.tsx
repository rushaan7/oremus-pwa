import type { Metadata } from "next";
import { TreasuryDetail } from "@/components/treasury/TreasuryViews";

export const metadata: Metadata = { title: "Prayer" };

export default async function PrayerDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <TreasuryDetail slug={slug} />;
}

export function generateStaticParams(){return [{"slug": "sign-of-cross"}, {"slug": "apostles-creed"}, {"slug": "our-father"}, {"slug": "hail-mary"}, {"slug": "glory-be"}, {"slug": "fatima-prayer"}, {"slug": "hail-holy-queen"}, {"slug": "rosary-collect"}, {"slug": "sub-tuum-praesidium"}, {"slug": "st-michael"}, {"slug": "eternal-father"}, {"slug": "sorrowful-passion"}, {"slug": "holy-god-trisagion"}, {"slug": "divine-mercy-closing"}, {"slug": "act-of-contrition"}, {"slug": "seven-sorrows-versicle"}, {"slug": "seven-sorrows-collect"}, {"slug": "angelus"}, {"slug": "regina-caeli"}, {"slug": "morning-offering"}, {"slug": "act-of-faith"}, {"slug": "act-of-hope"}, {"slug": "act-of-charity"}, {"slug": "guardian-angel"}, {"slug": "grace-before-meals"}, {"slug": "grace-after-meals"}, {"slug": "veni-creator"}, {"slug": "veni-sancte-spiritus"}, {"slug": "nicene-creed"}, {"slug": "litany-sacred-heart"}, {"slug": "litany-st-joseph"}, {"slug": "litany-holy-name"}, {"slug": "litany-saints"}, {"slug": "litany-dying"}, {"slug": "litany-humility"}, {"slug": "benediction"}, {"slug": "adoro-te-devote"}, {"slug": "ave-verum"}, {"slug": "anima-christi"}, {"slug": "spiritual-communion"}, {"slug": "acts-of-contrition"}, {"slug": "confession-guide"}, {"slug": "stations-of-the-cross"}, {"slug": "blessing-of-water"}, {"slug": "blessing-of-home"}, {"slug": "blessing-of-sick"}, {"slug": "prayers-for-dying"}, {"slug": "office-of-dead"}, {"slug": "litany-of-loreto"}, {"slug": "table-blessings"}, {"slug": "order-of-mass"},{"slug": "rite-major-exorcism"}];}
