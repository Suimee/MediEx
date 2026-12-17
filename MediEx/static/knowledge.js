document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("knowledge-search-form");
  const input = document.getElementById("knowledge-query");
  const status = document.getElementById("knowledge-status");
  const resultsBox = document.getElementById("knowledge-results");

  if (!form || !input || !status || !resultsBox) return;

  function addText(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const query = input.value.trim();

    if (query.length < 2) {
      status.textContent = "Enter at least 2 characters.";
      return;
    }

    status.textContent = "Searching disease names...";
    resultsBox.replaceChildren();

    try {
      const searchURL =
        window.location.origin +
        "/api/knowledge/search?q=" +
        encodeURIComponent(query);

      const response = await fetch(searchURL);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Search failed.");
      }

      if (data.results.length === 0) {
        status.textContent =
          "No matching disease found. Please search using a disease name.";
        return;
      }

      status.textContent =
        `${data.count} disease(s) found.`;

      data.results.forEach((item) => {
        const card = document.createElement("article");
        card.className = "knowledge-result";

        addText(card, "h3", item.disease);
        addText(card, "h4", "Corresponding symptoms");

        const list = document.createElement("ul");

        if (item.symptoms.length > 0) {
          item.symptoms.forEach((symptom) => {
            addText(list, "li", symptom);
          });
        } else {
          addText(list, "li", "No symptoms available.");
        }

        card.appendChild(list);
        resultsBox.appendChild(card);
      });

    } catch (error) {
      status.textContent = error.message;
    }
  });
});