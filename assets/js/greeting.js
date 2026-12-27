const desk = document.querySelector(".desk");
desk.addEventListener("click", () => {
  desk.classList.remove("hello");
  requestAnimationFrame(() => requestAnimationFrame(() => desk.classList.add("hello")));
});
