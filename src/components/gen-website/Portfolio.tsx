import { FC } from 'react';
import { motion } from 'framer-motion';

interface PortfolioProject {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  color: string;
  gradient: string;
  previewSvg: string;
}

const projects: PortfolioProject[] = [
  {
    id: '1',
    name: 'NOVA',
    tagline: 'AI productivity platform',
    description: 'An intelligent workspace that helps teams automate repetitive tasks and focus on what matters.',
    category: 'AI & Automation',
    color: '#00d4ff',
    gradient: 'linear-gradient(135deg, #00d4ff, #0088ff)',
    previewSvg: '<svg width="200" height="150" viewBox="0 0 200 150" fill="none"><rect width="200" height="150" rx="12" fill="rgba(0, 212, 255, 0.1)"/><path d="M20 80 Q100 20, 180 80" stroke="var(--accent)" stroke-width="2" fill="none"/><circle cx="100" cy="80" r="6" fill="var(--accent)"/><text x="100" y="85" font-family="Inter" font-size="8" fill="var(--text-secondary)" text-anchor="middle">NOVA</text></svg>',
  },
  {
    id: '2',
    name: 'VELO',
    tagline: 'Future mobility',
    description: 'Reimagining transportation with intelligent mobility solutions for the modern city.',
    category: 'Mobility & IoT',
    color: '#9b5cff',
    gradient: 'linear-gradient(135deg, #9b5cff, #c98bff)',
    previewSvg: '<svg width="200" height="150" viewBox="0 0 200 150" fill="none"><rect width="200" height="150" rx="12" fill="rgba(155, 92, 255, 0.1)"/><path d="M20 80 Q100 50, 180 80" stroke="var(--accent)" stroke-width="2" fill="none"/><circle cx="100" cy="80" r="6" fill="var(--accent)"/><text x="100" y="85" font-family="Inter" font-size="8" fill="var(--text-secondary)" text-anchor="middle">VELO</text></svg>',
  },
  {
    id: '3',
    name: 'LUMEN',
    tagline: 'Architecture studio',
    description: 'Designing spaces that blend functionality with artistic vision, creating environments that inspire.',
    category: 'Architecture & Design',
    color: '#00ffaa',
    gradient: 'linear-gradient(135deg, #00ffaa, #00cc88)',
    previewSvg: '<svg width="200" height="150" viewBox="0 0 200 150" fill="none"><rect width="200" height="150" rx="12" fill="rgba(0, 255, 170, 0.1)"/><path d="M20 80 Q100 40, 180 80" stroke="var(--accent)" stroke-width="2" fill="none"/><circle cx="100" cy="80" r="6" fill="var(--accent)"/><text x="100" y="85" font-family="Inter" font-size="8" fill="var(--text-secondary)" text-anchor="middle">LUMEN</text></svg>',
  },
  {
    id: '4',
    name: 'ORBIT',
    tagline: 'Next-generation SaaS',
    description: 'A scalable platform for enterprise teams to manage complex workflows with intelligence and ease.',
    category: 'SaaS & Platforms',
    color: '#ff6b35',
    gradient: 'linear-gradient(135deg, #ff6b35, #ff8c4c)',
    previewSvg: '<svg width="200" height="150" viewBox="0 0 200 150" fill="none"><rect width="200" height="150" rx="12" fill="rgba(255, 107, 53, 0.1)"/><path d="M20 80 Q100 60, 180 80" stroke="var(--accent)" stroke-width="2" fill="none"/><circle cx="100" cy="80" r="6" fill="var(--accent)"/><text x="100" y="85" font-family="Inter" font-size="8" fill="var(--text-secondary)" text-anchor="middle">ORBIT</text></svg>',
  },
];

const cardStyle = {
  background: 'linear-gradient(135deg, rgba(0, 212, 255, 0.05) 0%, transparent 50%)',
};

export const Portfolio: FC = () => {
  return (
    <section
      id="portfolio"
      className="py-24 px-6 relative"
      style={{ background: 'var(--bg-elevated)' }}
    >
      <div className="container">
        <div className="text-center mb-16">
          <motion.h2
            className="text-4xl md:text-5xl font-bold mb-4 animate-fade-in"
            animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
            Our work.
          </motion.h2>
          <motion.p
            className="text-[var(--text-tertiary)] max-w-2xl mx-auto animate-fade-in"
            animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 1, delay: 0.2, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
            Projects we're proud to have created for forward-thinking companies.
          </motion.p>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-6"
        >
          {projects.map((project) => (
            <motion.div
              key={project.id}
              className="group rounded-2xl bg-[var(--bg-card)] overflow-hidden transform hover:scale-[1.02] transition-transform"
              whileHover={{ y: -8, boxShadow: 'var(--shadow-glow)' }}
              animate={{ opacity: [0, 1], y: [30, 0], transition: { duration: 0.8, delay: project.id === '1' ? 0 : project.id === '2' ? 0.1 : project.id === '3' ? 0.2 : 0.3, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }}}
            >
              <div
                className="aspect-[4/3]"
                style={cardStyle}
              >
                {project.previewSvg}
              </div>
              <div className="p-6">
                <h3
                  className="text-xl font-bold mb-2 group-hover:text-[var(--accent)] transition-colors"
                >
                  {project.name}
                </h3>
                <p
                  className="text-[var(--text-secondary)] text-sm line-clamp-2"
                >
                  {project.description}
                </p>
                <p className="text-xs mt-2">
                  <span className="font-medium">{project.category}</span>
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};