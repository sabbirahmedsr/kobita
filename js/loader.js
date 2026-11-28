window.POEMS = window.POEMS || {};

function loadPoemFile(src) {
  return new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = src;
    tag.onload = resolve;
    tag.onerror = reject;
    document.body.appendChild(tag);
  });
}

async function loadAllPoems(list) {
  for (const item of list) {
    try {
      await loadPoemFile(item.file);
    } catch (err) {
      console.warn("Could not load:", item.file);
    }
  }
  return list
    .map((item) => ({
      id: item.id,
      ...(window.POEMS[item.id] || {})
    }))
    .filter((p) => p.title);
}