/* ==========================================================================
   Score sur 699 et NCLC estimé
   - Barème indicatif par niveau de question (A1 3 pts … C2 33 pts) : une série
     complète de 39 questions (4 A1, 6 A2, 9 B1, 10 B2, 6 C1, 4 C2) totalise 699.
   - Pour une série plus courte (démo), le score est ramené sur 699 au prorata.
   - Seuils NCLC du TCF Canada (barème IRCC) : À VALIDER par l'équipe avant mise en ligne.
   ========================================================================== */
export const POINTS = { A1: 3, A2: 9, B1: 15, B2: 21, C1: 26, C2: 33 };

export const NCLC_MIN = {
  co: [[10, 549], [9, 523], [8, 503], [7, 458], [6, 398], [5, 369], [4, 331]],
  ce: [[10, 549], [9, 524], [8, 499], [7, 453], [6, 406], [5, 375], [4, 342]]
};

export function scoreSeries(questions, answers) {
  let max = 0, got = 0, good = 0;
  questions.forEach((q, i) => {
    const p = POINTS[q.level] || 0;
    max += p;
    if (answers[i] === q.answer) { got += p; good += 1; }
  });
  const score = max ? Math.round((got / max) * 699) : 0;
  return { score, good, total: questions.length };
}

export function nclcFor(skill, score) {
  const row = (NCLC_MIN[skill] || []).find(([, min]) => score >= min);
  return row ? row[0] : null;
}
export const nclcLabel = (n) => (n === null ? 'NCLC < 4' : n === 10 ? 'NCLC 10+' : 'NCLC ' + n);
