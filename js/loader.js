window.POEMS = window.POEMS || {};

const loadedPoemPromises = new Map();

function getPoemMeta(item) {
  return {
    id: item.id,
    title: item.title || item.id.replace(/_/g, " "),
    file: item.file
  };
}

function loadPoemScript(item) {
  if (!item || !item.file) {
    return Promise.resolve(null);
  }

  if (window.POEMS[item.id] && window.POEMS[item.id].title) {
    return Promise.resolve({
      id: item.id,
      ...window.POEMS[item.id]
    });
  }

  if (loadedPoemPromises.has(item.id)) {
    return loadedPoemPromises.get(item.id);
  }

  const promise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-poem-id="${CSS.escape(item.id)}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(getLoadedPoem(item)), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${item.file}`)), { once: true });
      return;
    }

    const tag = document.createElement("script");
    tag.src = item.file;
    tag.async = true;
    tag.dataset.poemId = item.id;

    tag.onload = () => {
      resolve(getLoadedPoem(item));
    };

    tag.onerror = () => {
      loadedPoemPromises.delete(item.id);
      reject(new Error(`Could not load: ${item.file}`));
    };

    document.body.appendChild(tag);
  });

  loadedPoemPromises.set(item.id, promise);
  return promise;
}

function getLoadedPoem(item) {
  const poemData = window.POEMS[item.id];
  if (!poemData || !poemData.title) return null;
  return {
    id: item.id,
    ...poemData
  };
}

async function prefetchRemainingPoems(list, excludeId, concurrency = 6) {
  const queue = list.filter((item) => item.id !== excludeId);
  let index = 0;

  async function worker() {
    while (index < queue.length) {
      const current = queue[index++];
      try {
        await loadPoemScript(current);
      } catch (err) {
        console.warn("Background prefetch skipped:", current.file);
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, worker);
  await Promise.all(workers);
}