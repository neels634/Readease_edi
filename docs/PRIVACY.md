# READFLOW privacy

READFLOW is designed so that nothing about what you read leaves your computer unless you ask for it.

* **Settings** are stored in `chrome.storage.local` on your computer. They are not synced or sent anywhere.
* **No browsing history, analytics, tracking or telemetry.** READFLOW does not record which pages you visit.
* **AI is off until you consent.** The first AI request shows what will be sent and asks for permission. You can withdraw consent or turn the assistant off in Settings → AI Assistant.
* **Only the text you select is sent**, together with the action you chose, your active profile names (to tailor the answer), the explanation language and, only if you turn it on, the page title. Image descriptions send only that one image.
* **The backend is yours.** Requests go to the server URL in your settings (default `localhost`). Remote servers must use HTTPS, and Chrome asks you before READFLOW can reach a new host. The API key stays on that server; the extension never sees it.
* **The backend keeps nothing.** It does not log request text or answers. It forwards the request to the AI provider and returns the answer.
* **Notes** are saved only when you press *Save note*, only on your computer, and can be turned off, exported or deleted in Settings → Privacy & Security.
* **Delete everything** with Settings → Privacy & Security → *Clear all READFLOW data*, or by removing the extension.
* **Selected text is treated as data.** The backend wraps it so that instructions inside a web page cannot steer the AI.
