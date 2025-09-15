/**
 * Browser-based performance validation utilities for hover animations
 * Run these tests in the browser console or development tools
 */

export interface PerformanceMetrics {
  averageFrameTime: number;
  droppedFrames: number;
  totalFrames: number;
  animationDuration: number;
  memoryUsage?: {
    initial: number;
    final: number;
    growth: number;
  };
}

export class HoverAnimationValidator {
  private frameTimestamps: number[] = [];
  // Performance observer for advanced metrics
  private isRecording = false;

  /**
   * Validates hardware acceleration by checking CSS properties
   */
  static validateHardwareAcceleration(element: HTMLElement): boolean {
    const computedStyle = window.getComputedStyle(element);
    const transform = computedStyle.getPropertyValue('transform');
    const transition = computedStyle.getPropertyValue('transition');
    const willChange = computedStyle.getPropertyValue('will-change');

    console.group('🔧 Hardware Acceleration Check');
    console.log('Element:', element.className);
    console.log('Transform:', transform);
    console.log('Transition:', transition);
    console.log('Will-change:', willChange);
    
    // Check for hardware-accelerated properties
    const hasTransform = transition.includes('transform');
    const hasOptimizedProps = transition.includes('text-shadow') || transition.includes('filter');
    const hasWillChange = willChange !== 'auto' && willChange !== '';
    
    console.log('✅ Uses transform transitions:', hasTransform);
    console.log('✅ Uses GPU-accelerated properties:', hasOptimizedProps);
    console.log('✅ Has will-change optimization:', hasWillChange);
    console.groupEnd();

    return hasTransform && hasOptimizedProps;
  }

  /**
   * Measures frame rate during hover animations
   */
  async measureFrameRate(element: HTMLElement, duration: number = 1000): Promise<PerformanceMetrics> {
    this.frameTimestamps = [];
    this.isRecording = true;

    console.log('🎯 Starting frame rate measurement...');
    
    const startTime = performance.now();
    const initialMemory = (performance as any).memory?.usedJSHeapSize || 0;

    // Start recording frames
    const recordFrame = () => {
      if (this.isRecording) {
        this.frameTimestamps.push(performance.now());
        requestAnimationFrame(recordFrame);
      }
    };
    requestAnimationFrame(recordFrame);

    // Trigger hover animation
    element.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));

    // Wait for specified duration
    await new Promise(resolve => setTimeout(resolve, duration));

    // Stop hover
    element.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
    
    // Wait for animation to complete
    await new Promise(resolve => setTimeout(resolve, 300));

    this.isRecording = false;
    const endTime = performance.now();
    const finalMemory = (performance as any).memory?.usedJSHeapSize || 0;

    return this.calculateMetrics(startTime, endTime, initialMemory, finalMemory);
  }

  /**
   * Tests rapid hover interactions for performance stability
   */
  async testRapidHovers(element: HTMLElement, cycles: number = 50): Promise<PerformanceMetrics> {
    console.log(`🔄 Testing ${cycles} rapid hover cycles...`);
    
    const startTime = performance.now();
    const initialMemory = (performance as any).memory?.usedJSHeapSize || 0;

    this.frameTimestamps = [];
    this.isRecording = true;

    const recordFrame = () => {
      if (this.isRecording) {
        this.frameTimestamps.push(performance.now());
        requestAnimationFrame(recordFrame);
      }
    };
    requestAnimationFrame(recordFrame);

    // Perform rapid hover cycles
    for (let i = 0; i < cycles; i++) {
      element.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 10));
      element.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    this.isRecording = false;
    const endTime = performance.now();
    const finalMemory = (performance as any).memory?.usedJSHeapSize || 0;

    return this.calculateMetrics(startTime, endTime, initialMemory, finalMemory);
  }

  /**
   * Validates that intro animations are not affected by hover implementation
   */
  static async validateIntroCompatibility(titleElement: HTMLElement, taglineElement: HTMLElement): Promise<boolean> {
    console.group('🎬 Intro Animation Compatibility Test');
    
    // Reset to initial state
    titleElement.classList.remove('hero-wordmark__title--visible');
    taglineElement.classList.remove('hero-wordmark__tagline--visible');

    // Check initial styles
    const initialTitleStyle = window.getComputedStyle(titleElement);
    const initialTaglineStyle = window.getComputedStyle(taglineElement);

    console.log('Initial title opacity:', initialTitleStyle.opacity);
    console.log('Initial tagline opacity:', initialTaglineStyle.opacity);

    // Trigger intro animation
    titleElement.classList.add('hero-wordmark__title--visible');
    
    // Wait for title animation
    await new Promise(resolve => setTimeout(resolve, 800));
    
    taglineElement.classList.add('hero-wordmark__tagline--visible');

    // Test hover during intro
    titleElement.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    
    await new Promise(resolve => setTimeout(resolve, 200));
    
    titleElement.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));

    // Check final styles
    const finalTitleStyle = window.getComputedStyle(titleElement);
    const finalTaglineStyle = window.getComputedStyle(taglineElement);

    const introWorking = finalTitleStyle.opacity === '1' && finalTaglineStyle.opacity === '1';
    
    console.log('Final title opacity:', finalTitleStyle.opacity);
    console.log('Final tagline opacity:', finalTaglineStyle.opacity);
    console.log('✅ Intro animations working:', introWorking);
    console.groupEnd();

    return introWorking;
  }

  /**
   * Comprehensive performance test suite
   */
  static async runFullPerformanceTest(): Promise<void> {
    console.log('🚀 Starting comprehensive hover animation performance test...');
    
    const titleElement = document.querySelector('.hero-wordmark__title') as HTMLElement;
    const taglineElement = document.querySelector('.hero-wordmark__tagline') as HTMLElement;

    if (!titleElement || !taglineElement) {
      console.error('❌ Hero wordmark elements not found');
      return;
    }

    const validator = new HoverAnimationValidator();

    try {
      // 1. Hardware acceleration check
      console.log('\n1️⃣ Hardware Acceleration Validation');
      const titleAccelerated = this.validateHardwareAcceleration(titleElement);
      const taglineAccelerated = this.validateHardwareAcceleration(taglineElement);

      // 2. Frame rate measurement
      console.log('\n2️⃣ Frame Rate Measurement');
      const titleMetrics = await validator.measureFrameRate(titleElement, 1000);
      console.log('Title hover metrics:', titleMetrics);

      const taglineMetrics = await validator.measureFrameRate(taglineElement, 1000);
      console.log('Tagline hover metrics:', taglineMetrics);

      // 3. Rapid hover test
      console.log('\n3️⃣ Rapid Hover Stress Test');
      const rapidMetrics = await validator.testRapidHovers(titleElement, 100);
      console.log('Rapid hover metrics:', rapidMetrics);

      // 4. Intro compatibility test
      console.log('\n4️⃣ Intro Animation Compatibility');
      const introCompatible = await this.validateIntroCompatibility(titleElement, taglineElement);

      // 5. Performance summary
      console.log('\n📊 Performance Test Summary');
      console.log('='.repeat(50));
      console.log(`✅ Title hardware acceleration: ${titleAccelerated ? 'PASS' : 'FAIL'}`);
      console.log(`✅ Tagline hardware acceleration: ${taglineAccelerated ? 'PASS' : 'FAIL'}`);
      console.log(`✅ Title frame rate (${titleMetrics.averageFrameTime.toFixed(2)}ms avg): ${titleMetrics.averageFrameTime < 20 ? 'PASS' : 'FAIL'}`);
      console.log(`✅ Tagline frame rate (${taglineMetrics.averageFrameTime.toFixed(2)}ms avg): ${taglineMetrics.averageFrameTime < 20 ? 'PASS' : 'FAIL'}`);
      console.log(`✅ Rapid hover stability: ${rapidMetrics.droppedFrames < rapidMetrics.totalFrames * 0.1 ? 'PASS' : 'FAIL'}`);
      console.log(`✅ Intro compatibility: ${introCompatible ? 'PASS' : 'FAIL'}`);
      
      if (titleMetrics.memoryUsage && rapidMetrics.memoryUsage) {
        console.log(`✅ Memory stability: ${rapidMetrics.memoryUsage.growth < 0.1 ? 'PASS' : 'FAIL'}`);
      }

      console.log('='.repeat(50));
      console.log('🎉 Performance test completed!');

    } catch (error) {
      console.error('❌ Performance test failed:', error);
    }
  }

  private calculateMetrics(startTime: number, endTime: number, initialMemory: number, finalMemory: number): PerformanceMetrics {
    const totalDuration = endTime - startTime;
    const frameCount = this.frameTimestamps.length;
    
    // Calculate frame times
    const frameTimes: number[] = [];
    for (let i = 1; i < this.frameTimestamps.length; i++) {
      frameTimes.push(this.frameTimestamps[i] - this.frameTimestamps[i - 1]);
    }

    const averageFrameTime = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    const droppedFrames = frameTimes.filter(time => time > 20).length; // Frames longer than 20ms

    const metrics: PerformanceMetrics = {
      averageFrameTime,
      droppedFrames,
      totalFrames: frameCount,
      animationDuration: totalDuration,
    };

    if (initialMemory > 0 && finalMemory > 0) {
      metrics.memoryUsage = {
        initial: initialMemory,
        final: finalMemory,
        growth: (finalMemory - initialMemory) / initialMemory,
      };
    }

    return metrics;
  }
}

// Export for browser console usage
(window as any).HoverAnimationValidator = HoverAnimationValidator;