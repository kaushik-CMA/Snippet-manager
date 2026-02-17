export function initResizer() {
  const divider = document.getElementById("divider");
  const list = document.getElementById("panel-list");

  let isDragging = false;

  divider.addEventListener("mousedown", () => {
    isDragging = true;
    document.body.style.cursor = "col-resize";
  });

  document.addEventListener("mousemove", e => {
    if (!isDragging) return;

    const newWidth = e.clientX;

    if (newWidth < 180) return;
    if (newWidth > window.innerWidth - 200) return;

    list.style.width = newWidth + "px";
  });

  document.addEventListener("mouseup", () => {
    isDragging = false;
    document.body.style.cursor = "default";
  });
}