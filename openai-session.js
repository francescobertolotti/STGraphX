/* User-provided credentials live only in this page's memory. */
(function initOpenaiSession(global) {
  let sessionKey = "";
  const localServer = global.location?.protocol === "http:"
    && ["localhost", "127.0.0.1", "[::1]"].includes(global.location.hostname);
  const sources = [
    "help/README-8-TUPLE.md",
    ...[
      "01-introduzione-del-corso", "02-modellizzare-qualitativamente",
      "03-modellizzare-quantitativamente", "04-linee-guida-sistemi-dinamici",
      "05-sotto-teorie", "06-modellizzare-sistemi-sociali", "07-utilizzare-un-modello",
    ].map((chapter) => `libro/${chapter}/${chapter}.md`),
  ];
  async function loadCorpus() {
    const documents = await Promise.all(sources.map(async (source) => {
      try {
        // Relative URLs also work when GitHub Pages serves a project subdirectory.
        const response = await fetch(source, { credentials: "omit" });
        if (!response.ok) return [];
        let heading = "";
        return (await response.text()).split(/\r?\n/u).flatMap((text) => {
          const match = /^(#{1,6})\s+(.+)$/u.exec(text);
          if (match) heading = match[2].trim();
          return text.trim().length >= 90 ? [{ source, heading, text: text.trim() }] : [];
        });
      } catch (_error) { return []; }
    }));
    return documents.flat();
  }
  const tutor = global.DSGraphChatbotService.createChatbotService({
    apiKeyProvider: () => sessionKey,
    corpusProvider: loadCorpus,
  });
  global.DSGraphOpenaiSession = {
    saveKey(value) {
      const key = String(value || "").trim();
      if (!key) throw new Error("Enter an OpenAI API key before saving it.");
      sessionKey = key;
    },
    useDirectRequest(apiKey = "") {
      return Boolean(String(apiKey || "").trim() || sessionKey || (!localServer && !global.STGraphXChatbot?.ask));
    },
    ask(payload) { return tutor.ask(payload); },
    async decisions(payload) {
      if (!sessionKey) throw new Error("Enter and save your OpenAI API key in File > Manage data links and secrets.");
      const response = await fetch("https://api.openai.com/v1/decisions", {
        method: "POST",
        credentials: "omit",
        headers: { Authorization: `Bearer ${sessionKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, model: "gpt-6-luna" }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.error?.message || `OpenAI request failed (HTTP ${response.status}).`);
      return body;
    },
  };
})(globalThis);
