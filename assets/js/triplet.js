// Bookmarks from the original combined article, including the digit demo and its notes.
const tripletPost = document.getElementById("triplet-post");
if (tripletPost) {
  const chapters = new Map([
    ["0x01-triplet-loss-与-am-softmax", "0x00-triplet-loss-与-am-softmax"],
    ["0x02-批内难例挖掘与梯度累积", "0x01-批内难例挖掘与梯度累积"],
    ["0x03-单样本人脸训练与-qgap", "0x02-单样本人脸训练与-qgap"],
    ["0x06-大模型的识别与检索效果", "0x03-大模型的识别与检索效果"],
    ["0x07-固定类中心与特征兼容性", "0x04-固定类中心与特征兼容性"],
    ["0x08-人脸检索中的正交对齐实验", "0x05-人脸检索中的正交对齐实验"],
  ]);
  function followBookmark() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const retained = /^(digits|digit-group|prev-digit|next-digit|digit-index|fn(ref)?:(t4|queue|digits|faces))$/;
    const target = retained.test(id) ? id : chapters.get(id);
    if (target) location.replace(tripletPost.href + "#" + target);
  }
  window.addEventListener("hashchange", followBookmark);
  followBookmark();
}

for (const demo of document.querySelectorAll("#denominator")) {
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

for (const demo of document.querySelectorAll("#digits")) {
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
