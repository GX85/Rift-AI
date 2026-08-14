import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
}

export const Tooltip = ({ content, children, position = 'top', delay = 200 }: TooltipProps) => {
  const [isVisible, setIsVisible] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const childRef = useRef<HTMLElement>(null);

  const showTooltip = () => {
    timeoutRef.current = setTimeout(() => setIsVisible(true), delay);
  };

  const hideTooltip = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsVisible(false);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const positions = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  const arrows = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-transparent',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-transparent',
    left: 'left-full top-1/2 -translate-y-1/2 border-l-transparent',
    right: 'right-full top-1/2 -translate-y-1/2 border-r-transparent',
  };

  const enhancedChildren = React.cloneElement(children as React.ReactElement<any>, {
    ref: childRef,
    onMouseEnter: (e: React.MouseEvent) => { showTooltip(); children.props.onMouseEnter?.(e); },
    onMouseLeave: (e: React.MouseEvent) => { hideTooltip(); children.props.onMouseLeave?.(e); },
    onFocus: (e: React.FocusEvent) => { showTooltip(); children.props.onFocus?.(e); },
    onBlur: (e: React.FocusEvent) => { hideTooltip(); children.props.onBlur?.(e); },
    onTouchStart: (e: React.TouchEvent) => { showTooltip(); children.props.onTouchStart?.(e); },
    onTouchEnd: (e: React.TouchEvent) => { hideTooltip(); children.props.onTouchEnd?.(e); },
  });

  const tooltipContent = isVisible && childRef.current ? (
    createPortal(
      <motion.div
        className={`fixed z-[100] px-3 py-2 text-xs font-medium text-white rounded-lg whitespace-nowrap pointer-events-none ${positions[position]}`}
        style={{ '--tooltip-bg': 'rgba(17, 17, 19, 0.95)' } as React.CSSProperties}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.15 }}
        role="tooltip"
      >
        {content}
        <div
          className={`absolute w-0 h-0 border-4 border-transparent ${arrows[position]}`}
          style={{ borderColor: 'transparent transparent transparent transparent' } as React.CSSProperties}
        />
      </motion.div>,
      document.body
    )
  ) : null;

  return (
    <>
      {enhancedChildren}
      {tooltipContent}
    </>
  );
};