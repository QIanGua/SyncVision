/**
 * SafeMedia Backup - Landing Page Scripts
 * Handles: Navigation, Scroll Animations, FAQ Accordion, Mobile Menu
 */

(function() {
  'use strict';

  // --------------------------------------------------------------------------
  // DOM Elements
  // --------------------------------------------------------------------------
  const nav = document.getElementById('nav');
  const mobileToggle = document.getElementById('mobile-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const faqItems = document.querySelectorAll('.faq-item');
  const animatedElements = document.querySelectorAll('.animate-on-scroll');

  // --------------------------------------------------------------------------
  // Navigation: Scroll Effect
  // --------------------------------------------------------------------------
  let lastScrollY = 0;
  let ticking = false;

  function updateNav() {
    const scrollY = window.scrollY;
    
    // Add/remove scrolled class for background opacity
    if (scrollY > 50) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
    
    lastScrollY = scrollY;
    ticking = false;
  }

  window.addEventListener('scroll', function() {
    if (!ticking) {
      window.requestAnimationFrame(updateNav);
      ticking = true;
    }
  }, { passive: true });

  // Initial check
  updateNav();

  // --------------------------------------------------------------------------
  // Mobile Menu Toggle
  // --------------------------------------------------------------------------
  if (mobileToggle && mobileMenu) {
    mobileToggle.addEventListener('click', function() {
      mobileMenu.classList.toggle('active');
      mobileToggle.classList.toggle('active');
      
      // Animate hamburger to X
      const spans = mobileToggle.querySelectorAll('span');
      if (mobileMenu.classList.contains('active')) {
        spans[0].style.transform = 'rotate(45deg) translate(5px, 5px)';
        spans[1].style.opacity = '0';
        spans[2].style.transform = 'rotate(-45deg) translate(7px, -6px)';
      } else {
        spans[0].style.transform = '';
        spans[1].style.opacity = '1';
        spans[2].style.transform = '';
      }
    });

    // Close mobile menu when clicking a link
    mobileMenu.querySelectorAll('a').forEach(function(link) {
      link.addEventListener('click', function() {
        mobileMenu.classList.remove('active');
        mobileToggle.classList.remove('active');
        const spans = mobileToggle.querySelectorAll('span');
        spans[0].style.transform = '';
        spans[1].style.opacity = '1';
        spans[2].style.transform = '';
      });
    });
  }

  // --------------------------------------------------------------------------
  // Smooth Scroll for Anchor Links
  // --------------------------------------------------------------------------
  document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
    anchor.addEventListener('click', function(e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      
      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        e.preventDefault();
        const navHeight = nav ? nav.offsetHeight : 0;
        const targetPosition = targetElement.getBoundingClientRect().top + window.scrollY - navHeight - 20;
        
        window.scrollTo({
          top: targetPosition,
          behavior: 'smooth'
        });
      }
    });
  });

  // --------------------------------------------------------------------------
  // FAQ Accordion
  // --------------------------------------------------------------------------
  faqItems.forEach(function(item) {
    const question = item.querySelector('.faq-question');
    
    question.addEventListener('click', function() {
      const isActive = item.classList.contains('active');
      
      // Close all other items
      faqItems.forEach(function(otherItem) {
        if (otherItem !== item) {
          otherItem.classList.remove('active');
          otherItem.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
        }
      });
      
      // Toggle current item
      item.classList.toggle('active');
      question.setAttribute('aria-expanded', !isActive);
    });
  });

  // --------------------------------------------------------------------------
  // Scroll-triggered Animations (Intersection Observer)
  // --------------------------------------------------------------------------
  const observerOptions = {
    root: null,
    rootMargin: '-50px 0px',
    threshold: 0.1
  };

  const animationObserver = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        // Add stagger delay based on element index within its container
        const siblings = entry.target.parentElement.querySelectorAll('.animate-on-scroll');
        const index = Array.from(siblings).indexOf(entry.target);
        const delay = index * 100; // 100ms stagger
        
        setTimeout(function() {
          entry.target.classList.add('visible');
        }, delay);
        
        // Unobserve after animation
        animationObserver.unobserve(entry.target);
      }
    });
  }, observerOptions);

  // Observe all animated elements
  animatedElements.forEach(function(el) {
    animationObserver.observe(el);
  });

  // --------------------------------------------------------------------------
  // Parallax-like Subtle Effect on Hero (Optional, Performance-conscious)
  // --------------------------------------------------------------------------
  const heroVisual = document.querySelector('.hero-visual');
  
  if (heroVisual && window.innerWidth > 768) {
    let heroTicking = false;
    
    window.addEventListener('scroll', function() {
      if (!heroTicking) {
        window.requestAnimationFrame(function() {
          const scrollY = window.scrollY;
          const heroOffset = scrollY * 0.1;
          
          if (scrollY < 800) {
            heroVisual.style.transform = `translateY(${heroOffset}px)`;
          }
          
          heroTicking = false;
        });
        heroTicking = true;
      }
    }, { passive: true });
  }

  // --------------------------------------------------------------------------
  // Button Ripple Effect
  // --------------------------------------------------------------------------
  document.querySelectorAll('.btn-primary').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      const ripple = document.createElement('span');
      ripple.style.cssText = `
        position: absolute;
        width: 0;
        height: 0;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.3);
        transform: translate(-50%, -50%);
        pointer-events: none;
        animation: ripple 0.6s ease-out forwards;
        left: ${x}px;
        top: ${y}px;
      `;
      
      btn.style.position = 'relative';
      btn.style.overflow = 'hidden';
      btn.appendChild(ripple);
      
      setTimeout(function() {
        ripple.remove();
      }, 600);
    });
  });

  // Add ripple animation keyframes
  const style = document.createElement('style');
  style.textContent = `
    @keyframes ripple {
      to {
        width: 300px;
        height: 300px;
        opacity: 0;
      }
    }
  `;
  document.head.appendChild(style);

  // --------------------------------------------------------------------------
  // Performance: Lazy Load Images
  // --------------------------------------------------------------------------
  if ('loading' in HTMLImageElement.prototype) {
    // Native lazy loading supported
    document.querySelectorAll('img[loading="lazy"]').forEach(function(img) {
      img.src = img.src;
    });
  } else {
    // Fallback for older browsers
    const lazyImages = document.querySelectorAll('img[loading="lazy"]');
    const imageObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          const img = entry.target;
          img.src = img.src;
          imageObserver.unobserve(img);
        }
      });
    });
    
    lazyImages.forEach(function(img) {
      imageObserver.observe(img);
    });
  }

  // --------------------------------------------------------------------------
  // Console Easter Egg
  // --------------------------------------------------------------------------
  console.log('%c📷 SafeMedia Backup', 'font-size: 24px; font-weight: bold; color: #FF6B35;');
  console.log('%cYour photos deserve zero-compromise backup.', 'font-size: 14px; color: #D4A574;');
  console.log('%cOpen source & free forever: https://github.com/yourusername/sony-backup', 'font-size: 12px; color: #6BCF7F;');

})();
