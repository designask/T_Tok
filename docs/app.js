// Client-only version for GitHub Pages — no backend.
// Calls the public tikwm.com API directly from the browser.

const urlInput = document.getElementById("urlInput");
const goBtn = document.getElementById("goBtn");
const pasteBtn = document.getElementById("pasteBtn");
const statusEl = document.getElementById("status");
const result = document.getElementById("result");
const cover = document.getElementById("cover");
const titleEl = document.getElementById("title");
const authorEl = document.getElementById("author");
const dlNoWm = document.getElementById("dlNoWm");
const dlWm = document.getElementById("dlWm");
const dlMusic = document.getElementById("dlMusic");

const API = "https://www.tikwm.com";

function setStatus(msg, isError = false, loading = false) {
  statusEl.className = "status" + (isError ? " error" : "");
  statusEl.innerHTML = (loading ? '<span class="spinner"></span>' : "") + (msg || "");
}

function isTikTokUrl(url) {
  try {
    const u = new URL(url);
    return /(^|\.)tiktok\.com$/.test(u.hostname) || /(^|\.)douyin\.com$/.test(u.hostname);
  } catch {
    return false;
  }
}

function fix(p) {
  if (!p) return null;
  return p.startsWith("http") ? p : API + p;
}

// Try to force a real file download. Falls back to opening the URL
// in a new tab if the media host blocks cross-origin fetch (CORS).
async function downloadFile(mediaUrl, filename) {
  try {
    const res = await fetch(mediaUrl);
    if (!res.ok) throw new Error("fetch failed");
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    return true;
  } catch {
    // CORS or network issue — open in a new tab as fallback
    window.open(mediaUrl, "_blank");
    return false;
  }
}

async function resolveVideo(url) {
  const res = await fetch(`${API}/api/?hd=1&url=${encodeURIComponent(url)}`);
  if (!res.ok) throw new Error(`Service error ${res.status}`);
  const json = await res.json();
  if (json.code !== 0 || !json.data) {
    throw new Error(json.msg || "Could not resolve this video.");
  }
  const d = json.data;
  return {
    id: d.id,
    title: d.title || "",
    author: d.author?.nickname || d.author?.unique_id || "",
    cover: fix(d.cover),
    noWatermark: fix(d.hdplay) || fix(d.play),
    watermark: fix(d.wmplay),
    music: fix(d.music),
  };
}

async function fetchAndDownload() {
  const url = urlInput.value.trim();
  if (!url) return setStatus("Link එකක් දාන්න.", true);
  if (!isTikTokUrl(url)) return setStatus("හරි TikTok link එකක් දාන්න.", true);

  result.classList.add("hidden");
  goBtn.disabled = true;
  setStatus("Video එක හොයනවා...", false, true);

  try {
    const data = await resolveVideo(url);

    cover.src = data.cover || "";
    titleEl.textContent = data.title || "(title නැහැ)";
    authorEl.textContent = data.author ? "@" + data.author : "";

    const name = (data.id || "tiktok") + ".mp4";

    // Wire up the buttons for re-downloads
    dlNoWm.onclick = (e) => {
      e.preventDefault();
      downloadFile(data.noWatermark, name);
    };
    dlWm.onclick = (e) => {
      e.preventDefault();
      downloadFile(data.watermark, name);
    };
    dlMusic.onclick = (e) => {
      e.preventDefault();
      downloadFile(data.music, (data.id || "tiktok") + "-audio.mp3");
    };

    dlWm.style.display = data.watermark ? "" : "none";
    dlMusic.style.display = data.music ? "" : "none";
    result.classList.remove("hidden");

    if (!data.noWatermark) throw new Error("Video link එක හම්බුණේ නැහැ.");

    setStatus("Download පටන් ගන්නවා... ⬇️", false, true);
    const ok = await downloadFile(data.noWatermark, name);
    setStatus(
      ok
        ? "Download පටන් ගත්තා! ⬇️ පහළින් වෙනත් format ගන්නත් පුළුවන්."
        : "අලුත් tab එකක video එක open වුණා — එතනින් save කරගන්න (browser CORS නිසා).",
    );
  } catch (err) {
    setStatus(err.message || "Error එකක් ආවා.", true);
  } finally {
    goBtn.disabled = false;
  }
}

goBtn.addEventListener("click", fetchAndDownload);
urlInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") fetchAndDownload();
});

pasteBtn.addEventListener("click", async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      urlInput.value = text.trim();
      fetchAndDownload();
    }
  } catch {
    setStatus("Clipboard එක read කරන්න බැරි වුණා. Manual paste කරන්න.", true);
  }
});
