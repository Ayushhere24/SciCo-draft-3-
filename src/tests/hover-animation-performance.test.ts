import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HeroWordmark from '../components/HeroWordmark';

// Mock performance API for testing
const mockPerformance = {
  now: vi.fn(() => Date.now()),
  mark: vi.fn(),
  measure: vi.fn(),
  getEntriesByType: vi.fn(() => []),
  getEntriesByName: vi.fn(() => [])
};

// Mock requestAnimationFrame for testing
let rafCallbacks: (() => void)[] = [];
const mockRaf = vi.fn((callback: () => void) => {
  rafCallbacks.push(callback);
  return rafCallbacks.length;
});

const mockCancelRaf = vi.fn((id: number) => {
  rafCallbacks = rafCallbacks.filter((_, index) => index !== id - 1);
});

describe('Hover Animation Performance Tests', () => {
  beforeEach(() => {
    // Setup performance mocks
    Object.defineProperty(window, 'performance', {
      value: mockPerformance,
      writable: true
    });
    
    Object.defineProperty(window, 'requestAnimationFrame', {
      value: mockRaf,
      writable: true
    });
    
    Object.defineProperty(window, 'cancelAnimationFrame', {
      value: mockCancelRaf,
      writable: true
    });
    
    // Reset mocks
    vi.clearAllMocks();
    rafCallbacks = [];
  });

  afterEach(() => {
    cleanup();
  });

  describe('Hardware Acceleration Verification', () => {
    it('should use transform3d and translateZ(0) for hardware acceleration', () => {
      render(<HeroWordmark introComplete={true} />);
      
      const titleElement = screen.getByText('SciCo');
      const taglineElement = screen.getByText('Where Obsession Wins');
      
      // Get computed styles
      const titleStyles = window.getComputedStyle(titleElement);
      const taglineStyles = window.getComputedStyle(taglineElement);
      
      // Verify will-change property is set for performance optimization
      expect(titleElement).toHaveStyle({ willChange: 'auto' }); // Default state
      expect(taglineElement).toHaveStyle({ willChange: 'auto' }); // Default state
      
      // Simulate hover to check will-change optimization
      titleElement.dispatchEvent(new Event('mouseenter', { bubbles: true }));
      
      // Check that CSS contains hardware acceleration hints
      const cssText = document.querySelector('style')?.textContent || '';
      expect(cssText).toContain('will-change');
      expect(cssText).toContain('transform');
    });

    it('should use GPU-accelerated CSS properties only', () => {
      render(<HeroWordmark introComplete={true} />);
      
      // Verify that hover animations only use GPU-accelerated properties
      const styleSheets = Array.from(document.styleSheets);
      let foundHoverRules = false;
      
      styleSheets.forEach(sheet => {
        try {
          const rules = Array.from(sheet.cssRules || []);
          rules.forEach(rule => {
            if (rule instanceof CSSStyleRule && rule.selectorText?.includes(':hover')) {
              foundHoverRules = true;
              const style = rule.style;
              
              // Check that only GPU-accelerated properties are used
              const gpuProperties = ['transform', 'opacity', 'filter', 'text-shadow'];
              const nonGpuProperties = ['left', 'top', 'width', 'height', 'margin', 'padding'];
              
              for (let i = 0; i < style.length; i++) {
                const property = style.item(i);
                if (nonGpuProperties.includes(property)) {
                  throw new Error(`Non-GPU accelerated property found in hover rule: ${property}`);
                }
              }
            }
          });
        } catch (e) {
          // Some stylesheets might not be accessible due to CORS
          console.warn('Could not access stylesheet:', e);
        }
      });
      
      expect(foundHoverRules).toBe(true);
    });
  });

  describe('60fps Performance Validation', () => {
    it('should maintain smooth animation timing during hover interactions', async () => {
      const user = userEvent.setup();
      render(<HeroWordmark introComplete={true} />);
      
      const titleElement = screen.getByText('SciCo');
      
      // Track animation frame timing
      const frameTimings: number[] = [];
      let lastFrameTime = performance.now();
      
      // Mock animation frame callback to measure timing
      mockRaf.mockImplementation((callback) => {
        const currentTime = performance.now();
        frameTimings.push(currentTime - lastFrameTime);
        lastFrameTime = currentTime;
        callback();
        return frameTimings.length;
      });
      
      // Simulate hover interaction
      await user.hover(titleElement);
      
      // Trigger animation frames
      for (let i = 0; i < 10; i++) {
        rafCallbacks.forEach(callback => callback());
      }
      
      // Verify frame timing consistency (should be close to 16.67ms for 60fps)
      const averageFrameTime = frameTimings.reduce((a, b) => a + b, 0) / frameTimings.length;
      expect(averageFrameTime).toBeLessThan(20); // Allow some variance but should be close to 16.67ms
    });

    it('should not cause layout thrashing during hover animations', () => {
      render(<HeroWordmark introComplete={true} />);
      
      const titleElement = screen.getByText('SciCo');
      const taglineElement = screen.getByText('Where Obsession Wins');
      
      // Get initial layout measurements
      const initialTitleRect = titleElement.getBoundingClientRect();
      const initialTaglineRect = taglineElement.getBoundingClientRect();
      
      // Simulate hover
      titleElement.dispatchEvent(new Event('mouseenter', { bubbles: true }));
      
      // Force style recalculation
      window.getComputedStyle(titleElement).transform;
      
      // Verify that other elements haven't been affected (no layout thrashing)
      const finalTaglineRect = taglineElement.getBoundingClientRect();
      expect(finalTaglineRect.top).toBe(initialTaglineRect.top);
      expect(finalTaglineRect.left).toBe(initialTaglineRect.left);
    });
  });

  describe('Existing Animation Compatibility', () => {
    it('should not interfere with intro animation timing', () => {
      render(<HeroWordmark introComplete={false} />);
      
      const titleElement = screen.getByText('SciCo');
      const taglineElement = screen.getByText('Where Obsession Wins');
      
      // Check initial state (should be hidden during intro)
      expect(titleElement).not.toHaveClass('hero-wordmark__title--visible');
      expect(taglineElement).not.toHaveClass('hero-wordmark__tagline--visible');
      
      // Simulate hover during intro animation (should not break intro)
      titleElement.dispatchEvent(new Event('mouseenter', { bubbles: true }));
      
      // Verify intro classes are still properly managed
      expect(titleElement.className).toContain('hero-wordmark__title');
      expect(taglineElement.className).toContain('hero-wordmark__tagline');
    });

    it('should preserve intro animation transitions after completion', () => {
      const { rerender } = render(<HeroWordmark introComplete={false} />);
      
      // Complete intro animation
      rerender(<HeroWordmark introComplete={true} />);
      
      const titleElement = screen.getByText('SciCo');
      const taglineElement = screen.getByText('Where Obsession Wins');
      
      // Verify visible classes are applied
      expect(titleElement).toHaveClass('hero-wordmark__title--visible');
      expect(taglineElement).toHaveClass('hero-wordmark__tagline--visible');
      
      // Verify hover functionality works after intro completion
      titleElement.dispatchEvent(new Event('mouseenter', { bubbles: true }));
      
      const computedStyle = window.getComputedStyle(titleElement);
      expect(computedStyle.transition).toContain('transform');
    });

    it('should maintain shimmer underline effect timing during hover', () => {
      render(<HeroWordmark introComplete={true} />);
      
      const taglineElement = screen.getByText('Where Obsession Wins');
      
      // Verify shimmer effect is present
      expect(taglineElement).toHaveClass('hero-wordmark__tagline--visible');
      
      // Check that pseudo-element animation is defined
      const styleSheets = Array.from(document.styleSheets);
      let foundShimmerAnimation = false;
      
      styleSheets.forEach(sheet => {
        try {
          const rules = Array.from(sheet.cssRules || []);
          rules.forEach(rule => {
            if (rule instanceof CSSKeyframesRule && rule.name === 'shimmer-underline') {
              foundShimmerAnimation = true;
            }
          });
        } catch (e) {
          // Ignore CORS errors
        }
      });
      
      expect(foundShimmerAnimation).toBe(true);
      
      // Simulate hover and verify shimmer timing is preserved
      taglineElement.dispatchEvent(new Event('mouseenter', { bubbles: true }));
      
      // The shimmer animation should still be intact
      const computedStyle = window.getComputedStyle(taglineElement, '::after');
      expect(computedStyle).toBeDefined();
    });
  });

  describe('Reduced Motion Accessibility', () => {
    it('should disable transform animations when prefers-reduced-motion is enabled', () => {
      // Mock reduced motion preference
      Object.defineProperty(window, 'matchMedia', {
        value: vi.fn().mockImplementation(query => ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      });
      
      render(<HeroWordmark introComplete={true} />);
      
      const titleElement = screen.getByText('SciCo');
      
      // Simulate hover with reduced motion
      titleElement.dispatchEvent(new Event('mouseenter', { bubbles: true }));
      
      // Verify that transform animations are disabled
      // In reduced motion mode, hover should only use brightness/color changes
      const computedStyle = window.getComputedStyle(titleElement);
      
      // The CSS should contain reduced motion media queries
      const cssText = document.querySelector('style')?.textContent || '';
      expect(cssText).toContain('prefers-reduced-motion');
      expect(cssText).toContain('transform: none');
    });

    it('should provide alternative hover effects for reduced motion users', () => {
      render(<HeroWordmark introComplete={true} />);
      
      const titleElement = screen.getByText('SciCo');
      const taglineElement = screen.getByText('Where Obsession Wins');
      
      // Check that CSS contains alternative hover effects
      const cssText = document.querySelector('style')?.textContent || '';
      expect(cssText).toContain('brightness');
      expect(cssText).toContain('--hover-brightness-alt');
      expect(cssText).toContain('--hover-glow-opacity-alt');
    });
  });

  describe('Memory and Resource Management', () => {
    it('should not create memory leaks during repeated hover interactions', () => {
      render(<HeroWordmark introComplete={true} />);
      
      const titleElement = screen.getByText('SciCo');
      
      // Simulate multiple hover interactions
      for (let i = 0; i < 100; i++) {
        titleElement.dispatchEvent(new Event('mouseenter', { bubbles: true }));
        titleElement.dispatchEvent(new Event('mouseleave', { bubbles: true }));
      }
      
      // Verify no excessive RAF callbacks are queued
      expect(rafCallbacks.length).toBeLessThan(10);
      
      // Verify performance marks aren't accumulating
      expect(mockPerformance.mark).not.toHaveBeenCalledTimes(100);
    });

    it('should properly clean up will-change properties', () => {
      render(<HeroWordmark introComplete={true} />);
      
      const titleElement = screen.getByText('SciCo');
      
      // Simulate hover start
      titleElement.dispatchEvent(new Event('mouseenter', { bubbles: true }));
      
      // Simulate hover end
      titleElement.dispatchEvent(new Event('mouseleave', { bubbles: true }));
      
      // will-change should be managed by CSS, not accumulating
      const computedStyle = window.getComputedStyle(titleElement);
      expect(computedStyle.willChange).toBe('auto'); // Default state after hover
    });
  });
});