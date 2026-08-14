import { FC } from 'react';

import { Header } from './gen-website/Header';
import { Hero } from './gen-website/Hero';
import { Services } from './gen-website/Services';
import { Portfolio } from './gen-website/Portfolio';
import { Process } from './gen-website/Process';
import { CTA } from './gen-website/CTA';

export const GenWebsite: FC = () => {
  return (
    <div className="min-h-screen">
      <Header />

      <main className="pt-32">
        <Hero />

        <Services />

        <Portfolio />

        <Process />

        <CTA />
      </main>
    </div>
  );
};