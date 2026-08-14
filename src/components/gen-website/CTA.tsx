import { FC, useState } from 'react';
import { motion } from 'framer-motion';

export const CTA: FC = () => {
  const [clicked, setClicked] = useState(false);

  const bgStyle = {
    background: 'linear-gradient(135deg, var(--bg) 0%, var(--bg-elevated) 100%)',
    position: 'relative',
    overflow: 'hidden',
  };

  const gradientBgStyle = {
    background: 'radial-gradient(ellipse at 20% 20%, rgba(0, 212, 255, 0.15) 0%, transparent 50%), radial-gradient(ellipse at 80% 80%, rgba(155, 92, 255, 0.1) 0%, transparent 50%)',
  };

  const floatingStyle1 = {
    animation: 'float 20s ease-in-out infinite',
  };

  const floatingStyle2 = {
    animation: 'float 25s ease-in-out reverse infinite',
  };

  return (
    <section
      id="cta"
      className="relative min-h-[600px] flex items-center justify-center overflow-hidden"
      style={bgStyle}
    >
      <motion.div
        className="absolute inset-0"
        style={gradientBgStyle}
        whileHover={{ scale: 1.05 }}
      />

      <motion.div
        className="absolute top-0 left-0 w-64 h-64 rounded-full bg-[var(--accent)] opacity-10 pointer-events-none"
        style={floatingStyle1}
        animate={{ x: [0, 100, -100, 0], y: [0, -50, 50, 0], opacity: [0.3, 0.5, 0.3, 0.5] }}
      />

      <motion.div
        className="absolute bottom-0 right-0 w-96 h-96 rounded-full bg-[var(--accent-violet)] opacity-10 pointer-events-none"
        style={floatingStyle2}
        animate={{ x: [0, -80, 80, 0], y: [0, 60, -60, 0], opacity: [0.2, 0.4, 0.2, 0.4] }}
      />

      <div className="relative z-10 text-center max-w-5xl px-6">
        <motion.div
          whileInView={{ opacity: [0, 1], y: [40, 0], transition: { duration: 1, delay: 0.3, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' } }}
        >
          <p
            className="text-[var(--text-tertiary)] text-sm uppercase tracking-widest mb-6"
          >
            Ready to transform your digital presence?
          </p>
        </motion.div>

        <motion.h2
          className="text-5xl md:text-7xl lg:text-9xl font-bold text-[var(--text-primary)] leading-tight mb-6"
          animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, delay: 0.4, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
          Let's generate something impossible to ignore.
        </motion.h2>

        <motion.p
          className="text-[var(--text-secondary)] text-lg mb-8 max-w-2xl mx-auto"
          animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, delay: 0.6, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
          Tell us about your project and we'll create a digital experience that sets your brand apart.
        </motion.p>

        <motion.div
          className="flex flex-col sm:flex-row gap-4 justify-center"
          animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, delay: 0.8, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}}
        >
          <a
            href="#"
            className="relative block after:content-after after:hidden after:block after:w-full after:h-0.5 after:bg-[var(--accent)] after:bottom-0 after:left-0 after:transition-all after:duration-300 text-[var(--text-primary)] font-medium px-8 py-4 rounded-xl hover:bg-[var(--accent-dim)] transition-all text-lg"
            onClick={() => setClicked(true)}
          >
            Start your project
          </a>
          <a
            href="mailto:contact@gen.ai"
            className="relative block after:content-after after:hidden after:block after:w-full after:h-0.5 after:bg-[var(--accent-violet)] after:bottom-0 after:left-0 after:transition-all after:duration-300 text-[var(--text-primary)] font-medium px-8 py-4 rounded-xl border border-[var(--line)] border-transparent hover:bg-[var(--accent-violet-dim)] transition-all text-lg"
          >
            Contact us
          </a>
        </motion.div>
      </div>
    </section>
  );
};