import { still } from "./page.js";

// What comes into view rises into place, once. A few at once follow one another. What is already
// in view when the page opens is left alone (the opening has its own rise, in site.css), so
// nothing shown is taken away again.
if (!still && "IntersectionObserver" in window) {
  const watch = new IntersectionObserver(
    (entries) => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.style.setProperty("--delay", `${order++ * 70}ms`);
        entry.target.classList.add("shown");
        watch.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  const parts = document.querySelectorAll(
    "main section:not(.hero) :is(p.caps, h2, .lede, .source):not(article *, li *), .strip > li, .grid article, .phones figure, .downloads > li",
  );
  for (const part of parts) {
    if (part.getBoundingClientRect().top < innerHeight) continue;
    part.classList.add("reveal");
    watch.observe(part);
  }
}

const REPO = "Z3rio/sinai";

/** Which download fits the device this page is read on. */
function thisDevice() {
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(agent)) return "iphone";
  if (/Android/.test(agent)) return "android";
  if (/Windows/.test(agent)) return "windows";
  if (/Mac/.test(agent)) return "mac";
  if (/Linux|X11/.test(agent)) return "linux";
  return null;
}

const NAMES = {
  windows: "Windows",
  mac: "Mac",
  linux: "Linux",
  android: "Android",
  iphone: "iPhone",
};

// Asset names carry the version (`Sinai_0.2.0_x64-setup.exe`), so they are found by their ends.
const ASSETS = {
  windows: [/_x64-setup\.exe$/, /\.msi$/],
  mac: [/\.dmg$/],
  appimage: [/\.AppImage$/],
  deb: [/\.deb$/],
  android: [/\.apk$/],
};

const device = thisDevice();
const primary = document.querySelector("[data-primary]");
/** Marks the row of the downloads that fits this device. */
function yours(os) {
  const row = document.querySelector(`[data-os="${os}"]`);
  if (row === null) return;
  row.classList.add("yours");
  row.querySelector(".button")?.classList.remove("quiet");
  const here = document.createElement("span");
  here.className = "caps here";
  here.textContent = "This device";
  row.querySelector("h3").append(here);
}
if (device === "iphone") {
  // Until the iPhone app is out, the web version is the one to use there.
  primary.textContent = "Read in your browser";
  primary.href = "https://read.sinaibible.com/";
  document.querySelector("[data-web]")?.remove();
  yours("web");
} else if (device !== null) {
  primary.textContent = `Download for ${NAMES[device]}`;
  yours(device);
}

// The newest published release, from GitHub's API: the buttons point at its files. Without one
// (or offline) they stay on the releases page.
fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
  headers: { Accept: "application/vnd.github+json" },
})
  .then((response) => (response.ok ? response.json() : null))
  .then((release) => {
    const status = document.querySelector("[data-release]");
    if (release === null) {
      status.textContent =
        "The first release is almost out. Until it is, each download opens the releases page on GitHub.";
      return;
    }
    status.textContent = `Version ${release.tag_name.replace(/^v/, "")}. Free, on every device.`;
    for (const link of document.querySelectorAll("[data-asset]")) {
      const patterns = ASSETS[link.dataset.asset];
      const asset = patterns
        .map((pattern) => release.assets.find((candidate) => pattern.test(candidate.name)))
        .find(Boolean);
      if (asset !== undefined) link.href = asset.browser_download_url;
    }
    const mine = device === "linux" ? "appimage" : device;
    const direct = document.querySelector(`[data-asset="${mine}"]`);
    if (direct?.href.includes("/download/")) primary.href = direct.href;
  })
  .catch(() => {});
