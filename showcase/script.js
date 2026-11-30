const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".nav-links");

if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const isOpen = navigation.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navigation.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
    });
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

// This dashboard is a visual product preview. The values are intentionally
// static sample data and are labelled as such throughout the interface.
const periodButton = document.querySelector("#periodButton");
if (periodButton) {
  periodButton.addEventListener("click", () => {
    periodButton.setAttribute("aria-label", "This preview uses sample data for today");
    periodButton.title = "Sample data preview";
  });
}