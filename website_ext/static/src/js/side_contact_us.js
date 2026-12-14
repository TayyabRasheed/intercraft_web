document.addEventListener("DOMContentLoaded", () => {
    const close_button = document.getElementById("closeContactForm");
    const contact_us = document.getElementById("contactToggleBtn");
    const display_contactus = document.querySelector(".contact-form-overlay");

    if (!close_button || !contact_us || !display_contactus) {
        return;
    }

    close_button.addEventListener("click", () => {
        display_contactus.classList.remove("is-open");
    });

    contact_us.addEventListener("click", () => {
        display_contactus.classList.add("is-open");
    });
});
