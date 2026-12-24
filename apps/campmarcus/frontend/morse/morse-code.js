(function () {
  const morseList = {
    a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.",
    g: "--.", h: "....", i: "..", j: ".---", k: "-.-", l: ".-..",
    m: "--", n: "-.", o: "---", p: ".--.", q: "--.-", r: ".-.",
    s: "...", t: "-", u: "..-", v: "...-", w: ".--", x: "-..-",
    y: "-.--", z: "--.."
  };

  function translate(text) {
    let result = "";

    for (const character of text.toLowerCase()) {
      if (character === " ") {
        result = result.trimEnd() + " / ";
        continue;
      }

      const code = morseList[character];
      if (code) {
        result += `${code} `;
      }
    }

    return result.trim();
  }

  window.MorseCode = Object.freeze({ translate });
})();
