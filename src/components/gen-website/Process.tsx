import { FC } from 'react';
import { motion } from 'framer-motion';

export const Process: FC = () => {
  const stages = [
    { id: '1', title: 'Discover', subtitle: 'Research & Strategy', description: 'We understand your goals, audience, and requirements through deep discovery sessions.' },
    { id: '2', title: 'Design', subtitle: 'UI/UX Design', description: 'We create unique interfaces and experiences that resonate with your users.' },
    { id: '3', title: 'Build', subtitle: 'Development', description: 'We build robust, scalable websites and web applications with clean code.' },
    { id: '4', title: 'Launch', subtitle: 'Deployment', description: 'We deploy your solution and provide ongoing support for continued success.' },
  ];

  const iconStyle = {
    background: 'rgba(0, 212, 255, 0.15)',
  };

  return (
    <section
      id="process"
      className="py-24 px-6 relative"
      style={{ background: 'var(--bg-elevated)' }}
    >
      <div className="container">
        <div className="text-center mb-20">
          <motion.h2
            className="text-4xl md:text-5xl font-bold mb-4 animate-fade-in"
            animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
            From idea to launch.
          </motion.h2>
          <motion.p
            className="text-[var(--text-tertiary)] max-w-2xl mx-auto animate-fade-in"
            animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, delay: 0.2, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
            A proven process that turns your vision into a digital reality.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {stages.map((stage) => (
            <motion.div
              key={stage.id}
              className="rounded-2xl bg-[var(--bg-card)] p-8 border-t-4"
              style={{ borderColor: 'var(--accent)' }}
              animateIn={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center mb-6 flex-shrink-0"
                style={iconStyle}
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
                  <line x1={3} y1={3} x2={21} y2={21}></line>
                  <line x1={21} y1={3} x2={3} y2={21}></line>
                </svg>
              </div>

              <h3 className="text-xl font-bold mb-2">
                {stage.title}
              </h3>
              <p className="text-[var(--text-secondary)] text-base line-clamp-2">
                {stage.subtitle}
              </p>
              <p className="text-[var(--text-tertiary)] text-sm line-clamp-2">
                {stage.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};