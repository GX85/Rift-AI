import { FC } from 'react';
import { motion } from 'framer-motion';

interface Service {
  id: string;
  title: string;
  description: string;
  accent: string;
}

export const Services: FC = () => {
  const services: Service[] = [
    {
      id: '1',
      title: 'Web Design',
      description: 'Unique interfaces that capture your brand essence and engage visitors.',
      accent: '#00d4ff',
    },
    {
      id: '2',
      title: 'Development',
      description: 'Modern websites and web applications built for performance and scale.',
      accent: '#9b5cff',
    },
    {
      id: '3',
      title: 'AI Integration',
      description: 'AI tools and automation that enhance productivity and user experience.',
      accent: '#00ffaa',
    },
  ];

  const iconBgStyle = {
    background: 'rgba(0, 212, 255, 0.08)',
  };

  return (
    <section
      id="services"
      className="py-24 px-6 relative"
      style={{ background: 'var(--bg-elevated)' }}
    >
      <div className="container">
        <div className="text-center mb-16">
          <motion.h2
            className="text-4xl md:text-5xl font-bold mb-4 animate-fade-in"
            animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
            We build digital presence.
          </motion.h2>
          <motion.p
            className="text-[var(--text-tertiary)] max-w-2xl mx-auto animate-fade-in"
            animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, delay: 0.2, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
            A cohesive digital experience that transforms how your audience perceives your brand.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((service) => (
            <motion.div
              key={service.id}
              className="group rounded-2xl bg-[var(--bg-card)] p-8 transition-all duration-500 hover:bg-[var(--bg-card-hover)]"
              whileHover={{ y: -10, boxShadow: 'var(--shadow-glow-strong)' }}
              animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 0.8, delay: service.id === '1' ? 0 : service.id === '2' ? 0.2 : 0.4, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform"
                style={iconBgStyle}
              >
                <svg
                  width={24}
                  height={24}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x={3} y={3} width={18} height={18} rx={2} ry={2}></rect>
                  <line x1={3} y1={9} x2={21} y2={9}></line>
                  <line x1={9} y1={3} x2={9} y2={21}></line>
                </svg>
              </div>

              <h3 className="text-xl font-bold mb-3 group-hover:text-[var(--accent)] transition-colors">
                {service.title}
              </h3>
              <p className="text-[var(--text-secondary)] text-base line-clamp-2">
                {service.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};