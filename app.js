/* Vanilla JavaScript: no frameworks or accounts required for website visitors. */
(function () {
  "use strict";
  const people = Array.isArray(window.KIOSK_PEOPLE) ? window.KIOSK_PEOPLE : [];
  const settings = window.KIOSK_SETTINGS || {};
  const list = document.getElementById("people-list");
  const filters = document.getElementById("filters");
  const searchInput = document.getElementById("search-input");
  const modal = document.getElementById("film-modal");
  const videoStage = document.getElementById("video-stage");
  const closeButton = document.getElementById("modal-close");
  let category = "All stories";
  let lastFocus = null;

  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  };

  const safeHttp = (link) => {
    if (!link || typeof link !== "string") return null;
    try {
      const url = new URL(link, window.location.href);
      if (url.protocol === "https:" || url.protocol === "http:" || (url.protocol === "file:" && window.location.protocol === "file:")) return url;
    } catch (_) {}
    return null;
  };

  function videoSource(link) {
    const url = safeHttp(link);
    if (!url) return null;
    const host = url.hostname.toLowerCase();
    const path = url.pathname;
    if (host === "drive.google.com" || host === "www.drive.google.com") {
      const match = path.match(/\/file\/d\/([^/]+)/);
      const id = match ? match[1] : url.searchParams.get("id");
      if (id && /^[\w-]+$/.test(id)) {
        return {kind: "iframe", src: `https://drive.google.com/file/d/${id}/preview`};
      }
      return null;
    }
    if (host === "youtube.com" || host === "www.youtube.com" || host === "m.youtube.com" || host === "youtu.be" || host === "www.youtube-nocookie.com") {
      let id = host === "youtu.be" ? path.slice(1).split("/")[0] : (url.searchParams.get("v") || path.match(/\/(?:embed|shorts)\/([^/]+)/)?.[1]);
      if (id && /^[\w-]{11}$/.test(id)) return {kind:"iframe", src:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`};
    }
    if (host === "vimeo.com" || host === "www.vimeo.com" || host === "player.vimeo.com") {
      const id = path.match(/(?:video\/)?(\d+)/)?.[1];
      if (id) return {kind: "iframe", src: `https://player.vimeo.com/video/${id}?autoplay=1`};
    }
    if (/\.(mp4|webm|ogg)$/i.test(path)) return {kind:"video", src:url.href};
    // Android Chrome often cannot play .mov files. Convert to H.264/AAC .mp4 first.
    return null;
  }

  function portrait(person, className) {
    const wrap = make("span", className);
    const img = document.createElement("img");
    img.referrerPolicy = "no-referrer";
    img.src = person.image || "assets/portrait-placeholder.svg";
    img.alt = `Portrait of ${person.name}`;
    img.loading = "lazy";
    img.decoding = "async";
    img.style.objectPosition = person.imagePosition || "center";
    img.addEventListener("error", () => {
      if (!img.src.endsWith("portrait-placeholder.svg")) img.src = "assets/portrait-placeholder.svg";
    });
    wrap.append(img);
    return wrap;
  }

  function storyCard(person, index) {
    const row = make("article", "person-card");
    row.style.setProperty("--card-index", index);
    const photoButton = make("button", "portrait-button");
    photoButton.type = "button";
    photoButton.setAttribute("aria-label", `Explore ${person.name} and watch their film`);
    photoButton.append(portrait(person, "portrait-frame"));
    const play = make("span", "portrait-play");
    play.setAttribute("aria-hidden", "true");
    play.innerHTML = '<span class="play-triangle">▶</span><span>WATCH FILM</span>';
    photoButton.append(play);
    photoButton.addEventListener("click", () => openModal(person));

    const content = make("div", "person-copy");
    const rowTop = make("div", "person-topline");
    rowTop.append(make("span", "person-number", `0${index + 1} / 0${people.length}`));
    rowTop.append(make("span", "person-category", person.category || "Story"));
    const name = make("h3", "person-name", person.name);
    const title = make("p", "person-title", person.title || "");
    const description = make("p", "person-description", person.description || "");
    const credit = make("p", "person-credit");
    credit.append(make("span", "", `Photo: ${person.photoCredit || "source to be confirmed"}`));
    if (person.photoSource) {
      const info = safeHttp(person.photoSource);
      if (info && ["http:", "https:"].includes(info.protocol)) {
        const sourceLink = make("a", "", "Source");
        sourceLink.href = info.href;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
        credit.append(" · ", sourceLink);
      }
    }
    const bottom = make("div", "person-bottom");
    const dates = make("span", "person-dates", person.dates || "");
    const watch = make("button", "watch-link");
    watch.type = "button";
    watch.textContent = "Explore this story ↗";
    watch.addEventListener("click", () => openModal(person));
    bottom.append(dates, watch);
    content.append(rowTop, name, title, description, credit, bottom);
    row.append(photoButton, content);
    return row;
  }

  function render() {
    const term = searchInput.value.trim().toLowerCase();
    const filtered = people.filter(p => {
      const categoryMatch = category === "All stories" || p.category === category;
      const text = [p.name, p.title, p.description, p.category].join(" ").toLowerCase();
      return categoryMatch && text.includes(term);
    });
    list.replaceChildren(...filtered.map(p => storyCard(p, people.indexOf(p))));
    document.getElementById("empty-state").hidden = filtered.length > 0;
    document.getElementById("count-badge").textContent = `${filtered.length.toString().padStart(2, "0")} ${filtered.length === 1 ? "STORY" : "STORIES"}`;
  }

  function buildFilters() {
    const categories = ["All stories", ...new Set(people.map(p => p.category).filter(Boolean))];
    categories.forEach(item => {
      const button = make("button", "filter-button" + (item === category ? " is-active" : ""), item);
      button.type = "button";
      button.setAttribute("aria-pressed", String(item === category));
      button.addEventListener("click", () => {
        category = item;
        [...filters.children].forEach(b => {
          const active = b.textContent === category;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        render();
      });
      filters.append(button);
    });
  }

  function openModal(person) {
    lastFocus = document.activeElement;
    document.getElementById("modal-name").textContent = person.name;
    document.getElementById("modal-description").textContent = person.description || "";
    const src = videoSource(person.video);
    // Link remains available on phones if a third-party embedded player cannot load.
    const direct = document.getElementById("open-video-direct");
    const safeLink = safeHttp(person.video);
    if (safeLink && src) {
      direct.href = safeLink.href;
      direct.hidden = false;
    } else {
      direct.hidden = true;
      direct.removeAttribute("href");
    }
    videoStage.replaceChildren();
    if (src?.kind === "iframe") {
      const frame = document.createElement("iframe");
      frame.src = src.src;
      frame.title = `${person.name} — educational video`;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      videoStage.append(frame);
    } else if (src?.kind === "video") {
      const player = document.createElement("video");
      player.src = src.src;
      player.controls = true;
      player.autoplay = true;
      player.playsInline = true;
      videoStage.append(player);
    } else {
      const placeholder = make("div", "video-placeholder");
      const playIcon = make("div", "large-play", "▶");
      playIcon.setAttribute("aria-hidden", "true");
      placeholder.append(playIcon);
      placeholder.append(make("h3", "", "Film ready to connect"));
      placeholder.append(make("p", "", `Expected video: ${person.filmFilename || "Educational film"}. Add its Google Drive share link in content.js to enable playback.`));
      videoStage.append(placeholder);
    }
    modal.hidden = false;
    document.body.classList.add("modal-open");
    closeButton.focus();
  }

  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    videoStage.replaceChildren(); // unload iframe and stop audio/video playback
    document.body.classList.remove("modal-open");
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  closeButton.addEventListener("click", closeModal);
  modal.addEventListener("click", event => {
    if (event.target.dataset.closeModal === "true") closeModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeModal();
    if (!modal.hidden && event.key === "Tab") {
      // Keep focus on the modal's clearly visible close button / embedded player.
      const focusables = [closeButton, ...videoStage.querySelectorAll("iframe, video")];
      const n = focusables.length;
      const at = focusables.indexOf(document.activeElement);
      if (at < 0 || (event.shiftKey && at === 0)) {
        event.preventDefault(); focusables[n - 1].focus();
      } else if (!event.shiftKey && at === n - 1) {
        event.preventDefault(); focusables[0].focus();
      }
    }
  });
  searchInput.addEventListener("input", render);

  if (people.length) {
    const featured = people[0];
    const heroPhoto = document.getElementById("hero-photo");
    heroPhoto.referrerPolicy = "no-referrer";
    heroPhoto.src = featured.image || "assets/portrait-placeholder.svg";
    heroPhoto.style.objectPosition = featured.imagePosition || "center";
    document.getElementById("hero-person-name").textContent = `FEATURED / ${featured.name.toUpperCase()}`;
    const verticalLabel = document.querySelector(".vertical-label");
    verticalLabel.textContent = `STORIES THAT MOVE US   •   001—${String(people.length).padStart(3, "0")}`;
  }
  buildFilters();
  render();

  // Optional auto-return home for unattended, publicly accessible kiosks.
  // Disabled by default to avoid disrupting visitors while reading or watching.
  const idleMinutes = Number(settings.idleResetMinutes) || 0;
  if (idleMinutes > 0) {
    let timeout;
    const reset = () => {
      clearTimeout(timeout);
      // Never interrupt a currently opened film.
      timeout = setTimeout(() => {
        if (!modal.hidden) return;
        category = "All stories";
        searchInput.value = "";
        [...filters.children].forEach(b => {
          const active = b.textContent === category;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        render();
        window.scrollTo({top: 0, behavior: "smooth"});
      }, idleMinutes * 60000);
    };
    ["pointerdown", "touchstart", "keydown", "scroll"].forEach(name => document.addEventListener(name, reset, {passive: true}));
    reset();
  }
})();
