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

function setStatus(msg, isError = false, loading = false) {
  statusEl.className = "status" + (isError ? " error" : "");
  statusEl.innerHTML = (loading ? '<span class="spinner"></span>' : "") + (msg || "");
}

function dlLink(url, type) {
  return `/api/download?type=${type}&url=${encodeURIComponent(url)}`;
}

// Trigger an actual file download in the browser
function triggerDownload(href, filename) {
  const a = document.createElement("a");
  a.href = href;
  if (filename) a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// Paste link + click button => fetch info, then download the video directly
async function fetchAndDownload() {
  const url = urlInput.value.trim();
  if (!url) {
    setStatus("Link එකක් දාන්න.", true);
    return;
  }

  result.classList.add("hidden");
  goBtn.disabled = true;
  setStatus("Video එක හොයනවා...", false, true);

  try {
    const res = await fetch(`/api/info?url=${encodeURIComponent(url)}`);
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || "Failed.");

    // Fill the preview (shown after download starts, for re-downloads)
    cover.src = data.cover || "";
    titleEl.textContent = data.title || "(title නැහැ)";
    authorEl.textContent = data.author ? "@" + data.author : "";

    dlNoWm.href = dlLink(url, "nowm");
    dlWm.href = data.watermark ? dlLink(url, "wm") : "#";
    dlMusic.href = data.music ? dlLink(url, "music") : "#";

    dlWm.style.display = data.watermark ? "" : "none";
    dlMusic.style.display = data.music ? "" : "none";

    result.classList.remove("hidden");

    // Start the actual video download immediately (no watermark)
    triggerDownload(dlLink(url, "nowm"), (data.id || "tiktok") + ".mp4");
    setStatus("Download පටන් ගත්තා! ⬇️ පහළින් වෙනත් format download කරන්නත් පුළුවන්.");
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
