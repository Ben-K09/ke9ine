
(() => {
  const liveSection = document.getElementById("liveSec");
  if (!liveSection) return;

  const images = [
    "screensaver/screen1.jpg.JPEG",
    "screensaver/screen2.jpg.JPEG",
    "screensaver/screen3.jpg.JPEG",
    "screensaver/screen4.jpg.JPEG"
  ];

  // Remove an older slideshow if the script runs again
  document.getElementById("offlineSlideshow")?.remove();

  const style = document.createElement("style");

  style.textContent = `
    #offlineSlideshow {
      position: relative;
      width: min(480px, 86vw);
      aspect-ratio: 16 / 9;
      overflow: hidden;
      border-radius: 16px;
      background: #080914;
      margin: 40px auto;
      border: 1px solid #ff2e9355;
      box-shadow: 0 0 30px #ff2e9340;
    }

    #offlineSlideshow img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity 1.5s ease;
    }

    #offlineSlideshow img.active {
      opacity: 1;
    }

    #offlineSlideshow .screenLabel {
      position: absolute;
      bottom: 18px;
      left: 20px;
      z-index: 2;
      color: white;
      font-size: 13px;
      letter-spacing: 3px;
      text-shadow: 0 2px 8px black;
    }
  `;

  document.head.appendChild(style);

  const screen = document.createElement("div");
  screen.id = "offlineSlideshow";

  const label = document.createElement("div");
  label.className = "screenLabel";
  label.textContent = "KE9INE AFTER DARK";
  screen.appendChild(label);

  images.forEach((src, index) => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "KE9INE offline screensaver";

    if (index === 0) {
      img.classList.add("active");
    }

    img.onerror = () => {
      console.error("Screensaver image not found:", src);
    };

    screen.appendChild(img);
  });

  liveSection.insertAdjacentElement("afterend", screen);

  const slides = screen.querySelectorAll("img");
  let current = 0;

  function updateVisibility() {
    screen.hidden = !liveSection.hidden;
  }

  updateVisibility();

  new MutationObserver(updateVisibility).observe(liveSection, {
    attributes: true,
    attributeFilter: ["hidden"]
  });

  setInterval(() => {
    slides[current].classList.remove("active");
    current = (current + 1) % slides.length;
    slides[current].classList.add("active");
  }, 5000);
})();
