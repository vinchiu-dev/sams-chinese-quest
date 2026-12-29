// face.js: what one answer looks like. Math answers are numbers. Chinese and spelling answers are words, kept in p.txt by their place (1, 2, 3, 4).
export const face = (p, v) => (p?.txt ? (p.txt[v] ?? v) : v);
