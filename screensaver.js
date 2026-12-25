
(() => {
  const liveSection = document.getElementById("liveSec");
  if (!liveSection) return;

  const images = [
    "screensaver/screen1.jpg.jpeg",
    "screensaver/screen2.jpg.jpeg",
    "screensaver/screen3.jpg.jpeg",
    "screensaver/screen4.jpg.jpeg"
  ];

  const style = document.createElement("style");

  style.textContent = `
    #offlineSlideshow {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      border-radius: 16px;
      background: #080914;
      margin: 24px 0;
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

  screen.innerHTML = `
    <div class="screenLabel">KE9INE AFTER DARK</div>
  `;

  images.forEach((src, index) => {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "KE9INE offline screensaver";

    if (index === 0) {
      img.classList.add("active");
    }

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
