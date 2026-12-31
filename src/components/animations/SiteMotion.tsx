"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";

const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;
const REVEAL_SELECTOR =
  "main h1, main h2, main h3, main h4, main p, main li, footer h1, footer h2, footer h3, footer h4, footer p, footer li";
const VISUAL_REVEAL_SELECTOR =
  "main img:not(.site-intro-mark), main article, main figure, footer img";

function splitTextIntoLetters(element: HTMLElement) {
  if (element.dataset.letterReveal === "true") return;
  if (element.querySelector("a, button, input, select, textarea, [role='button'], [role='link']")) return;

  const accessibleText = element.textContent?.replace(/\s+/g, " ").trim() ?? "";
  if (!accessibleText) return;
  const isHeading = /^H[1-4]$/.test(element.tagName);

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    if (walker.currentNode.textContent?.trim()) textNodes.push(walker.currentNode as Text);
  }

  const characterCount = textNodes.reduce((count, node) => count + Array.from(node.data).length, 0);
  if (characterCount === 0) return;
  const delayPerCharacter = Math.min(22, 1800 / characterCount);
  let letterIndex = 0;
  const screenReaderText = isHeading ? null : document.createElement("span");

  if (isHeading && !element.hasAttribute("aria-label")) {
    element.setAttribute("aria-label", accessibleText);
  } else if (screenReaderText) {
    screenReaderText.className = "sr-only";
    screenReaderText.textContent = accessibleText;
  }

  textNodes.forEach((textNode) => {
    const fragment = document.createDocumentFragment();
    const segments = textNode.data.match(/\s+|[^\s]+/gu) ?? [];
    segments.forEach((segment) => {
      if (/^\s+$/u.test(segment)) {
        fragment.append(document.createTextNode(segment));
        return;
      }

      const word = document.createElement("span");
      word.className = "letter-reveal-word";
      Array.from(segment).forEach((character) => {
        const letter = document.createElement("span");
        letter.className = "letter-reveal-char";
        letter.setAttribute("aria-hidden", "true");
        letter.style.setProperty("--letter-delay", `${Math.round(letterIndex * delayPerCharacter)}ms`);
        letter.textContent = character;
        word.append(letter);
        letterIndex += 1;
      });
      fragment.append(word);
    });
    textNode.replaceWith(fragment);
  });

  if (screenReaderText) element.append(screenReaderText);
  element.dataset.letterReveal = "true";
}

export default function SiteMotion({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const [showIntro, setShowIntro] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const frame = window.requestAnimationFrame(() => setShowIntro(true));
    const timer = window.setTimeout(() => setShowIntro(false), 760);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in-view");
        entry.target.classList.remove("scroll-reveal-pending", "site-visual-reveal-pending");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" });

    const revealVisibleElements = () => {
      document.querySelectorAll(
        ".scroll-reveal-pending:not(.is-in-view), .site-visual-reveal-pending:not(.is-in-view)"
      ).forEach((element) => {
        const bounds = element.getBoundingClientRect();
        if (bounds.top >= window.innerHeight || bounds.bottom <= 0) return;
        element.classList.add("is-in-view");
        element.classList.remove("scroll-reveal-pending", "site-visual-reveal-pending");
        observer.unobserve(element);
      });
    };

    const observeText = (element: Element) => {
      if (!(element instanceof HTMLElement) || element.closest("[aria-hidden='true'], [data-no-scroll-reveal]")) return;
      if (element.classList.contains("scroll-reveal-text") || element.classList.contains("scroll-reveal-heading")) return;
      if (element.parentElement?.closest(REVEAL_SELECTOR)) return;
      splitTextIntoLetters(element);
      const isHeading = /^H[1-4]$/.test(element.tagName);
      element.classList.add(isHeading ? "scroll-reveal-heading" : "scroll-reveal-text");
      const bounds = element.getBoundingClientRect();
      if (bounds.top < window.innerHeight && bounds.bottom > 0) {
        element.classList.add("scroll-reveal-pending");
        window.requestAnimationFrame(() => element.classList.add("is-in-view"));
      } else {
        element.classList.add("scroll-reveal-pending");
        observer.observe(element);
      }
    };

    const observeVisual = (element: Element) => {
      if (!(element instanceof HTMLElement) || element.closest("[aria-hidden='true'], [data-no-scroll-reveal]")) return;
      if (element.classList.contains("site-visual-reveal") || element.style.opacity || element.style.transform) return;

      element.classList.add("site-visual-reveal");
      const bounds = element.getBoundingClientRect();
      if (bounds.top < window.innerHeight && bounds.bottom > 0) {
        element.classList.add("site-visual-reveal-pending");
        window.requestAnimationFrame(() => {
          element.classList.add("is-in-view");
          element.classList.remove("site-visual-reveal-pending");
        });
      } else {
        element.classList.add("site-visual-reveal-pending");
        observer.observe(element);
      }
    };

    const scan = (root: ParentNode) => {
      if (root instanceof Element && root.matches(REVEAL_SELECTOR)) observeText(root);
      if (root instanceof Element && root.matches(VISUAL_REVEAL_SELECTOR)) observeVisual(root);
      root.querySelectorAll(REVEAL_SELECTOR).forEach(observeText);
      root.querySelectorAll(VISUAL_REVEAL_SELECTOR).forEach(observeVisual);
    };

    scan(document);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof Element) scan(node);
      }));
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", revealVisibleElements, { passive: true });
    window.addEventListener("resize", revealVisibleElements);

    return () => {
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener("scroll", revealVisibleElements);
      window.removeEventListener("resize", revealVisibleElements);
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const selector = "button:not(:disabled), input[type='submit']:not(:disabled), [role='button']:not([aria-disabled='true']), a.inline-flex:not([aria-disabled='true'])";
    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLElement>(selector);
      if (!control) return;

      const bounds = control.getBoundingClientRect();
      control.style.setProperty("--press-x", `${event.clientX - bounds.left}px`);
      control.style.setProperty("--press-y", `${event.clientY - bounds.top}px`);
      const baseShadow = getComputedStyle(control).boxShadow;
      const withGoldTint = (opacity: number) =>
        `inset 0 0 0 999px rgba(250, 204, 21, ${opacity})${baseShadow === "none" ? "" : `, ${baseShadow}`}`;
      control.animate([
        { boxShadow: withGoldTint(0) },
        { boxShadow: withGoldTint(0.34), offset: 0.28 },
        { boxShadow: withGoldTint(0) },
      ], { duration: 560, easing: "ease-out" });
      control.classList.add("button-ripple-target");
      control.classList.remove("button-ripple-active");
      void control.offsetWidth;
      control.classList.add("button-ripple-active");

      const finishRipple = (animationEvent: AnimationEvent) => {
        if (animationEvent.target !== control) return;
        if (animationEvent.pseudoElement === "::after") {
          control.classList.remove("button-ripple-active");
          control.removeEventListener("animationend", finishRipple);
        }
      };
      control.addEventListener("animationend", finishRipple);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => document.removeEventListener("pointerdown", handlePointerDown, true);
  }, []);

  useEffect(() => {
    const selector = "button:not(:disabled), input[type='submit']:not(:disabled), [role='button']:not([aria-disabled='true']), a.inline-flex:not([aria-disabled='true'])";
    const handleClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLElement>(selector);
      if (!control || control.dataset.autoLoadingBound === "true") return;
      control.dataset.autoLoadingBound = "true";

      let loadingStarted = false;
      let updatedBeforeLoading = false;
      let maxWait: number | undefined;

      const clearLoading = () => {
        observer.disconnect();
        if (maxWait !== undefined) window.clearTimeout(maxWait);
        control.classList.remove("button-auto-loading");
        if (control.dataset.autoLoadingBusy === "true") {
          control.removeAttribute("aria-busy");
          delete control.dataset.autoLoadingBusy;
        }
      };

      const observer = new MutationObserver((records) => {
        const isOwnBusyUpdate = loadingStarted && records.every((record) =>
          record.target === control && record.attributeName === "aria-busy" && control.dataset.autoLoadingBusy === "true"
        );
        if (isOwnBusyUpdate) return;
        if (loadingStarted) clearLoading();
        else updatedBeforeLoading = true;
      });
      observer.observe(document.body, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["disabled", "aria-busy", "aria-expanded", "aria-pressed"],
      });

      window.setTimeout(() => {
        delete control.dataset.autoLoadingBound;
        if (
          updatedBeforeLoading ||
          !control.isConnected ||
          control.matches(":disabled, [aria-busy='true']") ||
          control.closest("form")?.querySelector("[aria-invalid='true'], [role='alert'], .text-red-500")
        ) {
          observer.disconnect();
          return;
        }

        loadingStarted = true;
        control.classList.add("button-auto-loading");
        control.dataset.autoLoadingBusy = "true";
        control.setAttribute("aria-busy", "true");
        maxWait = window.setTimeout(clearLoading, 15000);
      }, 240);
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  return (
    <MotionConfig
      transition={{ type: "tween", duration: 0.42, ease: SMOOTH_EASE }}
      reducedMotion="user"
    >
      <>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pathname}
            initial={{ opacity: reduceMotion ? 1 : 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: reduceMotion ? 1 : 0 }}
            transition={{
              duration: reduceMotion ? 0 : 0.24,
              ease: SMOOTH_EASE,
            }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
        <AnimatePresence>
          {showIntro && (
            <motion.div
              className="site-intro-loader"
              role="status"
              aria-label="Loading ABD WORLD"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.35 } }}
            >
              <div className="site-intro-content">
                <motion.div
                  className="site-intro-card"
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: SMOOTH_EASE }}
                >
                  <motion.img
                    className="site-intro-mark"
                    src="/company-logo.png"
                    alt="ABD WORLD"
                    initial={{ scale: 0.96 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.65, ease: SMOOTH_EASE }}
                  />
                </motion.div>
                <span className="site-intro-caption">PREPARING YOUR EXPERIENCE</span>
                <span className="site-intro-track" aria-hidden="true">
                  <motion.span
                    className="site-intro-progress"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.85, ease: SMOOTH_EASE }}
                  />
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    </MotionConfig>
  );
}