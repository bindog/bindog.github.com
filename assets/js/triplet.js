{
  const demo = document.querySelector("#denominator");
  const slider = demo.querySelector("#class-count");
  const mask = demo.querySelector("#mask-extra");
  const span = Math.log(1e8 / 751);
  const baseGrad = -750 / (Math.exp(12) + 750);
  const format = new Intl.NumberFormat("zh-CN");
  let classes;
  function update(count) {
    classes = count;
    const loss = Math.log1p(((mask.checked ? 751 : count) - 1) * Math.exp(-12));
    const percent = 100 * Math.exp(-loss);
    slider.setAttribute("aria-valuetext", format.format(count) + " 类");
    demo.querySelector("output").value = format.format(count);
    demo.querySelector(".ce-bar span").style.width = percent + "%";
    const [positive, rest] = demo.querySelectorAll("b");
    positive.textContent = percent.toFixed(2) + "%";
    rest.textContent = (100 - percent).toFixed(2) + "%";
    demo.querySelector(".ce-loss").textContent = "loss = " + loss.toFixed(4);
    const grad = Math.expm1(-loss); // p(target) - 1
    demo.querySelector(".ce-gradient").textContent =
      "正确类得分的梯度 " + grad.toFixed(5) + "（751 类时的 " + (grad / baseGrad).toFixed(2) + " 倍）";
  }
  mask.onchange = () => update(classes);
  slider.oninput = () => update(Math.round(751 * Math.exp(span * slider.value / slider.max)));
  for (const button of demo.querySelectorAll("button")) {
    button.onclick = () => {
      slider.value = slider.max * Math.log(button.value / 751) / span;
      update(+button.value);
    };
  }
  slider.oninput();
  demo.hidden = false;
}

{
  const demo = document.querySelector("#digits");
  const groups = JSON.parse(demo.querySelector("script").textContent);
  const group = demo.querySelector("select");
  const slider = demo.querySelector("input");
  const matches = demo.querySelector(".digit-matches");
  const titles = ["查询图片", "老查老", "新查新", "新查旧"];
  function show(index) {
    const rows = groups[group.value];
    slider.max = rows.length;
    slider.value = (index + rows.length) % rows.length + 1;
    demo.querySelector("output").value = slider.value + " / " + rows.length;
    const query = rows[slider.value - 1];
    const items = titles.map((title, i) => {
      const [hit, score] = i ? query[i + 2] : [];
      const [number, label, pixels] = i ? rows[hit] : query;
      const item = document.createElement("div");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 8;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "第" + number + "张，数字" + label);
      const ctx = canvas.getContext("2d");
      for (let p = 0; p < pixels.length; ++p) {
        ctx.fillStyle = "rgba(19, 41, 70," + parseInt(pixels[p], 17) / 16 + ")";
        ctx.fillRect(p % 8, Math.floor(p / 8), 1, 1);
      }
      const result = document.createElement("strong");
      const wrong = label !== query[1];
      result.textContent = label + (i ? (wrong ? " ×" : " ✓") : "");
      if (wrong) result.className = "miss";
      const value = document.createElement("small");
      value.textContent = i ? score.toFixed(4) : "余弦相似度";
      item.append(title, canvas, result, " #" + number, value);
      return item;
    });
    matches.replaceChildren(...items);
  }
  group.onchange = () => show(0);
  slider.oninput = () => show(slider.value - 1);
  demo.querySelector("#prev-digit").onclick = () => show(slider.value - 2);
  demo.querySelector("#next-digit").onclick = () => show(+slider.value);
  show(0);
  demo.hidden = false;
}
