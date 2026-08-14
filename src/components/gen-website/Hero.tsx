import { FC, useState, useEffect } from 'react';
import { motion } from 'framer-motion';

export const Hero: FC = () => {
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const [objectPos, setObjectPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setCursorPos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setObjectPos({
        x: cursorPos.x - window.innerWidth / 2,
        y: cursorPos.y - window.innerHeight / 2,
      });
    }, 50);
    return () => clearTimeout(timeout);
  }, [cursorPos.x, cursorPos.y]);

  const interactiveStyle = {
    width: 400,
    height: 400,
    background: 'radial-gradient(circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(0, 212, 255, 0.15), transparent 50%)',
    pointerEvents: 'none',
    position: 'relative',
  };

  const innerStyle = {
    width: 300,
    height: 300,
    border: '1px solid var(--line)',
    borderRadius: '50%',
    background: 'linear-gradient(135deg, rgba(0, 212, 255, 0.08) 0%, transparent 50%)',
    pointerEvents: 'none',
    position: 'relative',
  };

  return (
    <section
      className="min-h-screen relative flex items-center justify-center px-6 pb-24"
      style={{ minHeight: '80vh' }}
    >
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={interactiveStyle}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
      >
        <motion.div
          className="w-full h-full absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
          style={innerStyle}
          whileHover={{ scale: 1.05 }}
        >
          <motion.circle
            cx={150}
            cy={150}
            r={80}
            className="absolute inset-0 border-2 border-[var(--accent)] opacity-30"
            style={{ borderRadius: '50%' }}
            whileHover={{ r: 90 }}
            whileTap={{ r: 70 }}
          />
        </motion.div>
      </motion.div>

      <motion.div
        className="absolute w-8 h-8 rounded-full bg-[var(--accent)] pointer-events-none"
        style={{
          left: objectPos.x - 4,
          top: objectPos.y - 4,
          transition: {
            type: 'spring',
            stiffness: 300,
            damping: 30,
          },
        }}
      />

      <div className="relative z-10 max-w-5xl text-center px-6">
        <motion.h1
          className="text-5xl md:text-7xl lg:text-8xl font-bold mb-6 animate-fade-in"
          animate={{ opacity: [0, 1], y: [50, 0], transition: { duration: 1, delay: 0.2, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
          Digital experiences generated for growth.
        </motion.h1>

        <motion.p
          className="text-[var(--text-secondary)] text-lg mb-8 max-w-2xl mx-auto animate-fade-in"
          animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, delay: 0.4, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
          We design and build websites that make companies impossible to ignore.
        </motion.p>

        <div
          className="flex flex-col sm:flex-row gap-4 animate-fade-in"
          animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, delay: 0.6, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}
        >
          <a
            href="#services"
            className="relative block after:content-after after:hidden after:block after:w-full after:h-0.5 after:bg-[var(--accent)] after:bottom-0 after:left-0 after:transition-all after:duration-300 text-[var(--text-primary)] font-medium px-6 py-3 rounded-xl hover:bg-[var(--accent-dim)] transition-all"
          >
            Start a project
          </a>
          <a
            href="#portfolio"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors text-lg border border-[var(--line)] border-transparent hover:border-[var(--accent)] px-6 py-3 rounded-xl transition-all"
          >
            Explore our work
          </a>
        </div>
      </div>
    </section>
  );
};