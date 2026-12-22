// Marks a dashboard text kept outside a component (a label table, a status name) so the translation check finds it.
// It returns the English text unchanged; the component that shows it passes it through t().
export const msg = (text) => text;
