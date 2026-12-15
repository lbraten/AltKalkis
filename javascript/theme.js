(() => {
    const storageKey = "altkalkis-theme";
    const root = document.documentElement;
    let theme = "dark";

    try {
        theme = localStorage.getItem(storageKey) === "light" ? "light" : "dark";
    } catch (error) {
        console.warn("Kunne ikke lese lagret tema:", error);
    }

    root.dataset.theme = theme;

    document.addEventListener("DOMContentLoaded", () => {
        const button = document.querySelector(".topbar__theme");
        if (!button) return;
        const label = button.querySelector("span");

        const applyTheme = (nextTheme) => {
            theme = nextTheme;
            root.dataset.theme = theme;
            const isLight = theme === "light";
            button.setAttribute("aria-label", isLight ? "Bytt til mørkt tema" : "Bytt til lyst tema");
            if (label) label.textContent = isLight ? "Mørk modus" : "Lys modus";
            window.dispatchEvent(new Event("altkalkis:themechange"));
        };

        applyTheme(theme);
        button.addEventListener("click", () => {
            applyTheme(theme === "light" ? "dark" : "light");
            try {
                localStorage.setItem(storageKey, theme);
            } catch (error) {
                console.warn("Kunne ikke lagre valgt tema:", error);
            }
        });

        window.addEventListener("storage", (event) => {
            if (event.key === storageKey || event.key === null) {
                applyTheme(event.newValue === "light" ? "light" : "dark");
            }
        });
    });
})();
