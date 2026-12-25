
async function checkLiveStatus() {
  try {
    const response = await fetch(
      "videos.json?" + Date.now(),
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Status unavailable");
    }

    const data = await response.json();
    const id = data.live || null;

    if (id) {
      if (liveId !== id) {
        goLive(id);
      }
    } else if (liveId) {
      liveId = null;

      document.querySelector("#liveSec").hidden = true;
      document.querySelector(".hero").classList.remove("live");
      document.body.classList.remove("onair");
      document.querySelector("#liveBox").innerHTML = "";

      if (window.ScrollTrigger) {
        setTimeout(() => ScrollTrigger.refresh(), 100);
      }
    }
  } catch (error) {
    console.warn("Live status check failed:", error);
  }
}

checkLiveStatus();
setInterval(checkLiveStatus, 60000);
