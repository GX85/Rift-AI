import { FC, useState, useEffect } from 'react';
import { motion } from 'framer-motion';

export const Header: FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [showCTA, setShowCTA] = useState(false);

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 bg-[var(--bg)]/80 backdrop-filter blur-xl border-b border-[var(--line)]/40 transition-all duration-300"
      onScroll={() => {
        setIsScrolled(window.scrollY > 100);
      }}
    >
      <div className="container flex-between items-center justify-between h-16">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => window.location.href = '/'}>
          <div
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-violet)] flex items-center justify-center"
            style={{ fontSize: 24 }}
          >
            ���
          </div>
          <span className="text-[var(--text-primary)] text-lg font-bold tracking-tight">Gen</span>
          <span className="text-[var(--text-secondary)] text-sm">.ai</span>
        </div>
        <nav className="hidden md:flex items-center gap-8">
          <a
            href="#services"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors text-sm font-medium"
          >
            Work
          </a>
          <a
            href="#services"
            className="relative block after:content-after after:hidden after:block after:w-full after:h-0.5 after:bg-[var(--accent)] after:bottom-0 after:left-0 after:transition-all after:duration-300 text-[var(--text-primary)] hover:text-[var(--text-primary)] transition-colors text-sm font-medium"
          >
            Services
          </a>
          <a
            href="#portfolio"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors text-sm font-medium"
          >
            Portfolio
          </a>
          <a
            href="#process"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors text-sm font-medium"
          >
            Process
          </a>
        </nav>
        <div className="flex items-center gap-3">
          <a
            href="#cta"
            className="relative block after:content-after after:hidden after:block after:w-full after:h-0.5 after:bg-[var(--accent)] after:bottom-0 after:left-0 after:transition-all after:duration-300 text-[var(--text-primary)] font-medium px-4 py-2 rounded-xl hover:bg-[var(--accent-dim)] transition-all"
          >
            Start your project
          </a>
          <button
            className="md:hidden p-2 rounded-xl hover:bg-[var(--bg-card)] transition-colors"
            aria-label="Open menu"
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
              <line x1={3} y1={6} x2={21} y2={6}></line>
              <line x1={3} y1={12} x2={21} y2={12}></line>
              <line x1={3} y1={18} x2={21} y2={18}></line>
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
};